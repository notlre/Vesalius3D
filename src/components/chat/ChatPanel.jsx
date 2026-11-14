import { useEffect, useId, useRef, useState } from 'react'

const STARTERS = ['What does the atlas do?', 'Where is the femur?', 'Which muscles move the thumb?']
const buttonClass = 'min-h-11 rounded-xl border border-line px-3 font-sans text-xs text-mut transition-colors hover:bg-line hover:text-ink disabled:cursor-wait disabled:opacity-50'

export default function ChatPanel({ chat, onFocus }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const panelId = useId()
  const input = useRef(null)
  const transcript = useRef(null)
  const { messages, loading, error, send, stop, clear } = chat

  useEffect(() => {
    const element = transcript.current
    if (element && element.scrollHeight - element.scrollTop - element.clientHeight < 140) {
      element.scrollTop = element.scrollHeight
    }
  }, [messages])

  const submit = (event) => {
    event.preventDefault()
    if (loading || !draft.trim()) return
    send(draft)
    setDraft('')
    input.current?.focus()
  }

  return (
    <div className="shrink-0 rounded-2xl border border-line">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left font-sans text-[15px] font-medium text-ink"
      >
        <span>Ask Vesalius</span>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={open ? '' : '-rotate-90'}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div id={panelId} hidden={!open} className="viewer-scrollbar max-h-[60dvh] overflow-y-auto px-3 pb-3">
        <p className="m-0 mb-3 font-sans text-xs leading-relaxed text-mut">
          Anatomy study help for adults. Questions go to Gemini’s free service and may be reviewed or used to improve Google products.
          Avoid personal or sensitive information. Answers can be incomplete.
        </p>
        <div ref={transcript} role="log" aria-label="Anatomy conversation" aria-live="off" tabIndex={0} className="viewer-scrollbar max-h-[28dvh] space-y-3 overflow-y-auto overscroll-contain">
          {messages.map((message) => (
            <div key={message.id} className={message.role === 'user' ? 'rounded-xl bg-bg p-3' : 'px-1 py-2'}>
              <p className="m-0 mb-1 font-sans text-xs font-semibold text-ink">{message.role === 'user' ? 'You' : 'Vesalius'}</p>
              <p className="m-0 whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-ink">
                {message.content || 'Looking through the anatomy sources…'}
              </p>
              {message.complete && message.sources?.length > 0 && (
                <ul aria-label="Answer sources" className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0">
                  {message.sources.map((source) => (
                    <li key={source.number} className="flex max-w-full flex-wrap items-center gap-2">
                      <button type="button" onClick={() => onFocus(source.target)} className={buttonClass}>
                        [{source.number}] {source.title.replace('Vesalius3D · ', '')}
                      </button>
                      {source.reference && (
                        <a href={source.reference.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-sans text-xs text-mut underline underline-offset-2 hover:text-ink">
                          Reference
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {message.complete && message.focus && (
                <button type="button" className={buttonClass + ' mt-2'} onClick={() => onFocus(message.focus)}>Show again</button>
              )}
            </div>
          ))}
        </div>
        <p role="status" className="sr-only">{loading ? 'Vesalius is answering.' : messages.at(-1)?.role === 'assistant' ? messages.at(-1).content : ''}</p>
        {!messages.length && (
          <div className="mb-3 flex flex-wrap gap-2">
            {STARTERS.map((question) => <button key={question} type="button" disabled={loading} onClick={() => send(question)} className={buttonClass}>{question}</button>)}
          </div>
        )}
        <form onSubmit={submit} className="mt-3">
          <label htmlFor={panelId + '-question'} className="mb-1 block font-sans text-xs font-medium text-ink">Ask an anatomy question</label>
          <textarea
            ref={input}
            id={panelId + '-question'}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={500}
            rows={2}
            placeholder="What does this part do?"
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event)
            }}
            className="w-full resize-none rounded-xl border border-line bg-bg p-3 font-sans text-sm text-ink placeholder:text-mut"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {loading ? <button type="button" onClick={stop} className={buttonClass}>Stop answer</button>
              : <button type="submit" disabled={!draft.trim()} className={buttonClass}>Send question</button>}
            <button type="button" disabled={loading || !messages.length} onClick={clear} className={buttonClass}>Clear chat</button>
            <span className="ml-auto font-sans text-xs tabular-nums text-mut">{draft.length}/500</span>
          </div>
        </form>
        {error && <p role="alert" className="mb-0 mt-2 font-sans text-sm text-ink">{error}</p>}
      </div>
    </div>
  )
}
