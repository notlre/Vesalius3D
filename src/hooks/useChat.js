import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { readEvents } from '../utils/chatStream'
import { referenceKey, partLabel } from '../utils/chatReferences'
import { validateFocusGroup, validateFocusTarget } from '../utils/anatomyTargets'

function validatedRelated(related, sources) {
  if (!Array.isArray(related)) return []
  const sourceNumbers = new Set((Array.isArray(sources) ? sources : [])
    .map((source) => source?.number)
    .filter((number) => Number.isInteger(number) && number > 0))

  const seen = new Set()
  const validated = []
  for (const item of related) {
    const target = validateFocusTarget(item?.target)
    const label = typeof item?.label === 'string' ? item.label.trim() : ''
    const citedNumbers = Array.isArray(item?.sourceNumbers) ? [...new Set(item.sourceNumbers)] : []
    if (!target || target.partId == null || item?.relation !== 'attachment' || !label
      || label !== partLabel(target.system, target.partId)
      || !citedNumbers.length
      || citedNumbers.some((number) => !Number.isInteger(number) || number <= 0 || !sourceNumbers.has(number))) continue
    const key = `${target.system}:${target.partId}`
    if (seen.has(key)) continue
    seen.add(key)
    validated.push({ target, label, relation: 'attachment', sourceNumbers: citedNumbers })
    if (validated.length === 12) break
  }
  return validated
}

function citedWebsiteTargets(sources) {
  return sources.flatMap((source) => {
    const target = source?.type === 'website' ? validateFocusTarget(source.target) : null
    return target ? [target] : []
  })
}

function sameTarget(left, right) {
  return left.system === right.system && left.region === right.region && left.partId === right.partId
}

function safeHttpsUrl(value) {
  if (typeof value !== 'string') return null
  try {
    return new URL(value).protocol === 'https:' ? value : null
  } catch {
    return null
  }
}

function sanitizeSources(value) {
  const numbers = new Set()
  return (Array.isArray(value) ? value : []).flatMap((source) => {
    if (!source || typeof source !== 'object' || Array.isArray(source)) return []
    const { number, type, title } = source
    if (!Number.isInteger(number) || number <= 0 || numbers.has(number)
      || !['website', 'document'].includes(type) || typeof title !== 'string' || !title.trim()) return []

    const url = type === 'document' ? safeHttpsUrl(source.url) : source.url
    if (type === 'document' && !url) return []
    numbers.add(number)
    const referenceUrl = safeHttpsUrl(source.reference?.url)
    return [{
      number,
      type,
      title: title.trim(),
      url: typeof url === 'string' ? url : '',
      target: type === 'website' ? validateFocusTarget(source.target) : null,
      reference: referenceUrl ? { url: referenceUrl } : null,
    }]
  })
}

function supportedGroup(group, sources, related, relatedWasProvided) {
  const target = validateFocusGroup(group)
  if (!target || !sources.length) return null
  const evidence = relatedWasProvided ? related.map(({ target: item }) => item) : citedWebsiteTargets(sources)
  const available = new Set(evidence.filter((item) => item.partId != null)
    .map((item) => `${item.system}:${item.region}:${item.partId}`))
  return target.partIds.every((partId) => available.has(`${target.system}:${target.region}:${partId}`)) ? target : null
}

export function useChat(context, onFocus, onFocusGroup = () => {}, navigationRevision = 0, onAuthRequired = null) {
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [retryStatus, setRetryStatus] = useState('')
  const [references, setReferences] = useState([])
  const active = useRef(null)
  const current = useRef({ context, onFocus, onFocusGroup, navigationRevision, onAuthRequired })
  useLayoutEffect(() => {
    current.current = { context, onFocus, onFocusGroup, navigationRevision, onAuthRequired }
  }, [context, onFocus, onFocusGroup, navigationRevision, onAuthRequired])
  useEffect(() => () => active.current?.abort(), [])

  const stop = () => {
    active.current?.abort()
    setRetryStatus('')
  }
  const clear = () => {
    stop()
    setMessages([])
    setError('')
    setReferences([])
  }

  const addReference = (reference) => {
    if (references.some((item) => referenceKey(item) === referenceKey(reference))) return 'duplicate'
    if (references.length >= 5) return 'limit'
    setReferences((previous) => previous.length >= 5
      || previous.some((item) => referenceKey(item) === referenceKey(reference)) ? previous : [...previous, { ...reference }])
    return 'added'
  }
  const removeReference = (reference) => setReferences((previous) => previous.filter((item) => referenceKey(item) !== referenceKey(reference)))

  const send = async (text) => {
    const question = text.trim()
    if (active.current || !question || question.length > 500) return
    const sentReferences = references.map((reference) => ({ ...reference }))
    const userReferences = sentReferences.map((reference) => ({ ...reference }))
    const history = messages
      .filter((message) => message.complete && typeof message.content === 'string' && message.content.trim())
      .slice(-5)
      .map(({ role, content }) => ({ role, content }))
    const controller = new AbortController()
    active.current = controller
    const sentNavigationRevision = navigationRevision
    const userId = crypto.randomUUID()
    const answerId = crypto.randomUUID()
    setMessages((previous) => [...previous,
      { id: userId, role: 'user', content: question, references: userReferences },
      { id: answerId, role: 'assistant', content: '', sources: [] },
    ])
    setReferences([])
    setLoading(true)
    setError('')
    setRetryStatus('')
    let result
    let resultReceived = false
    try {
      const accessToken = supabase ? (await supabase.auth.getSession()).data.session?.access_token : null
      if (!accessToken) {
        current.current.onAuthRequired?.()
        throw new Error('Sign in to ask Vesalius.')
      }
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          messages: [...history, { role: 'user', content: question }],
          context: { system: context.system },
          references: sentReferences.map((reference) => Object.fromEntries(
            Object.entries(reference).filter(([key]) => key !== 'label'),
          )),
        }),
        signal: controller.signal,
      })
      if (!response.ok) {
        const data = await response.json().catch(() => null)
        if (response.status === 401) current.current.onAuthRequired?.()
        throw new Error(data?.error ?? 'Chat is unavailable. Please try again.')
      }
      await readEvents(response.body, (event) => {
        if (controller.signal.aborted) return
        if (event.type === 'error') throw new Error(event.value)
        if (event.type === 'status') {
          if (!resultReceived) setRetryStatus(typeof event.value === 'string' ? event.value : '')
        } else if (event.type === 'result') {
          setRetryStatus('')
          result = event.value
          resultReceived = true
        }
      })
      if (!result || controller.signal.aborted) throw new Error('The answer was interrupted.')
      if (typeof result.answer !== 'string') throw new Error('The answer could not be validated.')

      const sources = sanitizeSources(result.sources)
      const sourceTargets = citedWebsiteTargets(sources)
      const related = validatedRelated(result.related, sources)
      const hasFocus = result.focus !== undefined && result.focus !== null
      const hasFocusGroup = result.focusGroup !== undefined && result.focusGroup !== null
      const focusCandidate = hasFocus && !hasFocusGroup ? validateFocusTarget(result.focus) : null
      const focus = focusCandidate && sourceTargets.some((target) => sameTarget(target, focusCandidate)) ? focusCandidate : null
      const relatedWasProvided = Object.prototype.hasOwnProperty.call(result, 'related')
      const focusGroup = hasFocusGroup && !hasFocus
        ? supportedGroup(result.focusGroup, sources, related, relatedWasProvided)
        : null
      setMessages((previous) => previous.map((message) => {
        if (message.id === answerId) return { ...message, content: result.answer, sources, focus, focusGroup, related, relatedWasProvided, complete: true }
        return message.id === userId ? { ...message, complete: true } : message
      }))
      if (current.current.navigationRevision === sentNavigationRevision) {
        if (focus) current.current.onFocus?.(focus)
        else if (focusGroup) current.current.onFocusGroup?.(focusGroup)
      }
    } catch (failure) {
      setRetryStatus('')
      setMessages((previous) => previous.filter((message) => message.id !== answerId))
      setError(controller.signal.aborted ? 'Answer stopped.' : failure.message)
    } finally {
      if (active.current === controller) {
        active.current = null
        setLoading(false)
      }
    }
  }
  return { messages, loading, error, retryStatus, references, addReference, removeReference, send, stop, clear }
}
