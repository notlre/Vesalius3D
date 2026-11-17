import { useEffect, useRef, useState } from 'react'
import { readEvents } from '../utils/chatStream'
import { chatHistory } from '../utils/chatHistory'

export function useChat(context, onFocus) {
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const active = useRef(null)
  const current = useRef({ context, onFocus, selection: 0 })
  useEffect(() => {
    const changed = JSON.stringify(current.current.context) !== JSON.stringify(context)
    current.current = { context, onFocus, selection: current.current.selection + Number(changed) }
  }, [context, onFocus])
  useEffect(() => () => active.current?.abort(), [])

  const stop = () => active.current?.abort()
  const clear = () => {
    stop()
    setMessages([])
    setError('')
  }

  const send = async (text) => {
    const question = text.trim()
    if (active.current || !question || question.length > 500) return
    const controller = new AbortController()
    active.current = controller
    const userId = crypto.randomUUID()
    const answerId = crypto.randomUUID()
    const sentContext = JSON.stringify(context)
    const selectionKey = `${sentContext}:${current.current.selection}`
    const history = chatHistory(messages, selectionKey)
      .concat({ role: 'user', content: question }).slice(-5)
    setMessages((previous) => [...previous,
      { id: userId, role: 'user', content: question, selectionKey },
      { id: answerId, role: 'assistant', content: '', sources: [], selectionKey },
    ])
    setLoading(true)
    setError('')
    let result
    try {
      const response = await fetch('/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history, context }), signal: controller.signal,
      })
      if (!response.ok) {
        const data = await response.json().catch(() => null)
        throw new Error(data?.error ?? 'Chat is unavailable. Please try again.')
      }
      await readEvents(response.body, (event) => {
        if (controller.signal.aborted) return
        if (event.type === 'error') throw new Error(event.value)
        if (event.type === 'text') {
          setMessages((previous) => previous.map((message) => message.id === answerId
            ? { ...message, content: message.content + event.value } : message))
        }
        if (event.type === 'result') result = event.value
      })
      if (!result || controller.signal.aborted) throw new Error('The answer was interrupted.')
      setMessages((previous) => previous.map((message) => {
        if (message.id === answerId) return { ...message, content: result.answer, sources: result.sources, focus: result.focus, complete: true }
        return message.id === userId ? { ...message, complete: true } : message
      }))
      if (result.focus && `${JSON.stringify(current.current.context)}:${current.current.selection}` === selectionKey) current.current.onFocus(result.focus)
    } catch (failure) {
      setMessages((previous) => previous.filter((message) => message.id !== answerId))
      setError(controller.signal.aborted ? 'Answer stopped.' : failure.message)
    } finally {
      if (active.current === controller) {
        active.current = null
        setLoading(false)
      }
    }
  }
  return { messages, loading, error, send, stop, clear }
}
