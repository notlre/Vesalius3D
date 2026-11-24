import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { currentReference, referenceCatalog, referenceKey } from '../../utils/chatReferences'
import { searchParts } from '../../utils/searchParts'
import './chat.css'

const STARTERS = ['What does the atlas do?', 'Where is the femur?', 'Which muscles move the thumb?']

function AnswerText({ message, onFocus }) {
  return message.content.split(/(\[\d+\])/g).map((text, index) => {
    const source = message.complete && message.sources?.find((item) => `[${item.number}]` === text)
    return source
      ? source.type === 'website'
        ? <button key={index} type="button" className="chat-inline-citation" aria-label={`Show source ${source.number}, ${source.title}`} onClick={() => onFocus(source.target)}>{text}</button>
        : <a key={index} className="chat-inline-citation" href={source.url} target="_blank" rel="noreferrer" aria-label={`Open source ${source.number}, ${source.title}`}>{text}</a>
      : text
  })
}

export default function ChatPanel({ chat, onFocus, open, onClose, contextLabel, system, context, part, triggerRef }) {
  const [draft, setDraft] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [referenceCategory, setReferenceCategory] = useState('part')
  const [referenceQuery, setReferenceQuery] = useState('')
  const panelId = useId()
  const input = useRef(null)
  const transcript = useRef(null)
  const referenceSearch = useRef(null)
  const referenceButton = useRef(null)
  const followAnswer = useRef(true)
  const { messages, loading, error, references, addReference, removeReference, send, stop, clear } = chat
  const catalog = useMemo(() => referenceCatalog(), [])
  const choices = useMemo(() => {
    const selected = new Set(references.map(referenceKey))
    return searchParts(catalog, referenceQuery).filter((item) => item.kind === referenceCategory && !selected.has(referenceKey(item))).slice(0, 60)
  }, [catalog, referenceCategory, referenceQuery, references])

  useEffect(() => {
    if (!open) return
    const trigger = triggerRef.current
    input.current?.focus({ preventScroll: true })
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      if (pickerOpen) { setPickerOpen(false); return }
      onClose()
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [open, onClose, triggerRef, pickerOpen])

  useEffect(() => {
    const element = transcript.current
    if (open && messages.length && element && followAnswer.current) {
      element.scrollTop = element.scrollHeight
    }
  }, [messages, open])

  useEffect(() => {
    if (pickerOpen) referenceSearch.current?.focus()
    else if (open) referenceButton.current?.focus({ preventScroll: true })
  }, [pickerOpen, open])

  const submit = (event) => {
    event.preventDefault()
    if (loading || !draft.trim()) return
    followAnswer.current = true
    send(draft)
    setDraft('')
    input.current?.focus()
  }

  return (
    <section
      id="vesalius-chat"
      role="dialog"
      aria-modal="false"
      aria-labelledby={panelId + '-title'}
      aria-hidden={!open}
      inert={!open}
      data-open={open}
      className="vesalius-chat"
    >
      <header className="chat-header">
        <div className="chat-title-row">
          <span className="chat-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l-3 3V11.5A7.5 7.5 0 0 1 9.5 4h3A7.5 7.5 0 0 1 20 11.5Z" />
              <path d="M7 10h8M7 14h5" />
            </svg>
          </span>
          <div className="chat-heading">
            <p className="chat-eyebrow">Your anatomy study partner</p>
            <h2 id={panelId + '-title'} className="sr-only">Ask Vesalius</h2>
          </div>
          <button type="button" onClick={() => { setPickerOpen(false); onClose() }} className="chat-icon-button" aria-label="Close chat and return to anatomy" title="Return to anatomy">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <div className="chat-context-row">
          <p className="chat-context"><span>{system === 'skeletal' ? 'Skeletal' : 'Muscular'}</span> · {contextLabel}</p>
          <button type="button" disabled={loading || !(messages.length || draft || references.length)} onClick={() => { clear(); setDraft(''); setPickerOpen(false) }} className="chat-text-button">Clear chat</button>
        </div>
      </header>

      <div
        ref={transcript}
        role="log"
        aria-label="Anatomy conversation"
        aria-live="off"
        tabIndex={0}
        onScroll={(event) => {
          const element = event.currentTarget
          followAnswer.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80
        }}
        className="chat-transcript viewer-scrollbar"
      >
        {!messages.length && (
          <div className="chat-welcome">
            <h3>Understand what you’re seeing.</h3>
            <p>Explore a structure, compare anatomy, or find a part in the viewer.</p>
            <div className="chat-starters">
              {STARTERS.map((question) => (
                <button key={question} type="button" disabled={loading} onClick={() => { followAnswer.current = true; send(question) }}>
                  <span>{question}</span>
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5" /></svg>
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((message) => (
          <article key={message.id} className={`chat-message chat-message--${message.role}`}>
            <p className="chat-speaker">{message.role === 'user' ? 'You' : 'Vesalius'}</p>
            <div className="chat-message-body">
              {message.content
                ? <AnswerText message={message} onFocus={onFocus} />
                : <span className="chat-pending" aria-label="Looking through the anatomy sources"><span aria-hidden="true"><i /><i /><i /></span></span>}
            </div>
            {message.role === 'user' && message.references?.length > 0 && <div className="chat-message-references" aria-label="Question references">{message.references.map((reference) => <span key={referenceKey(reference)}>{reference.label}</span>)}</div>}
            {message.complete && message.sources?.length > 0 && (
              <div className="chat-sources">
                <p className="chat-eyebrow">Sources</p>
                <ul aria-label="Answer sources">
                  {message.sources.map((source) => (
                    <li key={source.number}>
                      {source.type === 'website' ? <button type="button" onClick={() => onFocus(source.target)} className="chat-source-button">
                        <span className="chat-source-number">{source.number}</span>
                        {source.title.replace('Vesalius3D · ', '')}
                      </button> : <a href={source.url} target="_blank" rel="noreferrer" className="chat-source-button"><span className="chat-source-number">{source.number}</span>{source.title}</a>}
                      {source.type !== 'website' && source.reference && (
                        <a href={source.reference.url} target="_blank" rel="noreferrer" className="chat-reference">Reference</a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {message.complete && message.focus && (
              <button type="button" className="chat-text-button chat-show-again" onClick={() => onFocus(message.focus)}>Show again in viewer</button>
            )}
          </article>
        ))}
      </div>

      <p role="status" className="sr-only">{loading ? 'Vesalius is answering.' : messages.at(-1)?.role === 'assistant' ? messages.at(-1).content : ''}</p>
      <footer className="chat-composer viewer-scrollbar">
        {error && <p role="alert" className="chat-error">{error}</p>}
        {references.length > 0 && <div className="chat-reference-chips" aria-label="References for next question">{references.map((reference) => <span className="chat-reference-chip" key={referenceKey(reference)}>{reference.label}<button type="button" onClick={() => removeReference(reference)} aria-label={`Remove ${reference.label}`}>×</button></span>)}</div>}
        {pickerOpen && open && <section className="chat-reference-picker" aria-label="Add an anatomy reference">
          <div className="chat-reference-picker-head"><strong>Add a reference</strong><button type="button" className="chat-text-button" onClick={() => setPickerOpen(false)}>Done</button></div>
          <div className="chat-reference-categories" aria-label="Reference type">{[['model', 'Models'], ['region', 'Regions'], ['part', 'Parts']].map(([kind, label]) => <button key={kind} type="button" aria-pressed={referenceCategory === kind} onClick={() => setReferenceCategory(kind)}>{label}</button>)}</div>
          <input ref={referenceSearch} aria-label="Search anatomy references" value={referenceQuery} onChange={(event) => setReferenceQuery(event.target.value)} placeholder="Search models, regions, or parts" />
          <div className="chat-reference-options" aria-label="Anatomy references">
            {choices.map((reference) => <button key={referenceKey(reference)} type="button" disabled={references.length >= 5} onClick={() => { addReference(reference); setReferenceQuery('') }}><span>{reference.label}</span><small>{reference.kind}</small></button>)}
            {!choices.length && <p>No matching references.</p>}
          </div>
          {references.length >= 5 && <p className="chat-reference-limit">Remove a reference to add another.</p>}
        </section>}
        <div className="chat-composer-tools">
          <button ref={referenceButton} type="button" className="chat-reference-add" aria-expanded={pickerOpen} onClick={() => setPickerOpen((value) => !value)}>Add reference</button>
          <button type="button" className="chat-reference-add" onClick={() => {
            const reference = currentReference(context, part)
            const label = reference.kind === 'model' ? `${system} model` : `${part?.label ?? contextLabel} · ${system}`
            addReference({ ...reference, label })
          }}>Add current selection</button>
        </div>
        <details className="chat-privacy">
          <summary>Privacy &amp; study limits</summary>
          <p>Avoid personal details. Questions, recent chat context, and attached anatomy references go to Gemini’s free service and may be reviewed or used to improve Google products. Answers may be wrong. Educational anatomy only; no personal medical assessment or recommendations.</p>
        </details>
        <form onSubmit={submit}>
          <label htmlFor={panelId + '-question'} className="sr-only">Your question</label>
          <div className="chat-input-pill">
          <textarea
            ref={input}
            id={panelId + '-question'}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={500}
            rows={1}
            placeholder="Ask Vesalius"
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event)
            }}
          />
            {loading
              ? <button type="button" onClick={stop} className="chat-send-button" aria-label="Stop answer" title="Stop answer"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" /></svg></button>
              : <button type="submit" disabled={!draft.trim()} className="chat-send-button" aria-label="Send question" title="Send question"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m21 3-6 18-4-8-8-4 18-6Z" /><path d="m11 13 10-10" /></svg></button>}
          </div>
        </form>
      </footer>
    </section>
  )
}
