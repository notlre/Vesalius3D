import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { orderReferenceSuggestions, partLabel, partReference, referenceCatalog, referenceKey } from '../../utils/chatReferences'
import { groupTargets, validateFocusGroup, validateFocusTarget } from '../../utils/anatomyTargets'
import { searchParts } from '../../utils/searchParts'
import './chat.css'

const MAX_DRAFT_LENGTH = 500
const referenceText = (reference) => reference.label.split(' · ')[0]

function withInsertedReference(text, token, trigger) {
  if (trigger) {
    const before = text.slice(0, trigger.start)
    const after = text.slice(trigger.end)
    const spacer = !after || !/^[\s?.,;:!)\]}]/u.test(after) ? ' ' : ''
    const withSpace = `${before}${token}${spacer}${after}`
    if (withSpace.length <= MAX_DRAFT_LENGTH) {
      return { value: withSpace, caret: trigger.start + token.length + spacer.length, truncated: false }
    }
    const compact = `${before}${token}${after}`
    if (compact.length <= MAX_DRAFT_LENGTH) {
      return { value: compact, caret: trigger.start + token.length, truncated: false }
    }
    return { value: `${before}${after}`, caret: trigger.start, truncated: true }
  }
  if (text.toLowerCase().includes(token.toLowerCase())) return { value: text, caret: null, truncated: false }
  const prefix = text && !/\s$/u.test(text) ? `${text} ` : text
  const withSpace = `${prefix}${token} `
  if (withSpace.length <= MAX_DRAFT_LENGTH) return { value: withSpace, caret: null, truncated: false }
  const compact = `${prefix}${token}`
  if (compact.length <= MAX_DRAFT_LENGTH) return { value: compact, caret: null, truncated: false }
  return { value: text, caret: null, truncated: true }
}

const STARTERS = ['What does the atlas do?', 'Where is the femur?', 'Which muscles move the thumb?']

function findReferenceTrigger(value, caret) {
  const beforeCaret = value.slice(0, caret)
  const start = beforeCaret.lastIndexOf('@')
  if (start < 0) return null
  const previous = beforeCaret[start - 1]
  const boundaryChars = ['(', '[', '{', '"', "'", '<', ',', '.', ';', ':', '?', '!']
  if (previous && !/\s/u.test(previous) && !boundaryChars.includes(previous)) return null
  const query = beforeCaret.slice(start + 1)
  if (/[\r\n]/u.test(query)) return null
  return { start, end: caret, caret, query }
}

function AnswerText({ message, onFocus }) {
  return message.content.split(/(\[\d+\])/g).map((text, index) => {
    const source = message.complete && message.sources?.find((item) => `[${item.number}]` === text)
    const target = source?.type === 'website' ? validateFocusTarget(source.target) : null
    return target
      ? <button key={index} type="button" className="chat-inline-citation" aria-label={`Show source ${source.number}, ${source.title}`} onClick={() => onFocus?.(target)}>{text}</button>
      : source?.type === 'document'
        ? <a key={index} className="chat-inline-citation" href={source.url} target="_blank" rel="noreferrer" aria-label={`Open source ${source.number}, ${source.title}`}>{text}</a>
        : text
  })
}

function groupTitle(group, catalog) {
  const region = catalog.find((item) => item.kind === 'region' && item.system === group.system && item.region === group.region)
  const label = region?.label.split(' · ')[0] ?? group.region
  return `${label} · ${group.system === 'skeletal' ? 'Skeletal' : 'Muscular'}`
}

function MessageGroups({ message, catalog, onFocusGroup }) {
  const groups = []
  const seen = new Set()
  const addGroup = (group) => {
    const valid = validateFocusGroup(group)
    if (!valid) return
    const key = `${valid.system}:${valid.region}`
    if (seen.has(key)) return
    seen.add(key)
    groups.push(valid)
  }
  addGroup(message.focusGroup)
  const evidenceTargets = message.relatedWasProvided
    ? (message.related ?? []).map(({ target }) => target)
    : message.focusGroup
      ? (message.sources ?? []).flatMap((source) => {
        const target = source?.type === 'website' ? validateFocusTarget(source.target) : null
        return target ? [target] : []
      })
      : []
  for (const group of groupTargets(evidenceTargets)) {
    addGroup(group)
  }
  if (!groups.length) return null

  return <div className="chat-result-groups" aria-label="Anatomy groups">
    {groups.map((group) => {
      const title = groupTitle(group, catalog)
      const labels = group.partIds.map((partId) => partLabel(group.system, partId)).filter(Boolean)
      return <section className="chat-result-group" key={`${group.system}:${group.region}`}>
        <div>
          <strong>{title}</strong>
          <span>{group.partIds.length} {group.partIds.length === 1 ? 'part' : 'parts'}</span>
        </div>
        {labels.length > 0 && <ul aria-label={`${title} members`}>{labels.map((label) => <li key={label}>{label}</li>)}</ul>}
        <button type="button" className="chat-group-action" onClick={() => {
          const target = validateFocusGroup(group)
          if (target) onFocusGroup?.(target)
        }}>Show group in viewer</button>
      </section>
    })}
  </div>
}

export default function ChatPanel({ chat, onFocus, onFocusGroup, open, onClose, contextLabel, context, part, system, triggerRef }) {
  const [draft, setDraft] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [referenceQuery, setReferenceQuery] = useState('')
  const [activeChoice, setActiveChoice] = useState(0)
  const [referenceStatus, setReferenceStatus] = useState(null)
  const panelId = useId()
  const pickerListId = `${panelId}-reference-options`
  const input = useRef(null)
  const transcript = useRef(null)
  const referenceSearch = useRef(null)
  const referenceOptions = useRef(null)
  const pickerTrigger = useRef(null)
  const pickerOpenRef = useRef(false)
  const panelWasOpen = useRef(false)
  const restoreCaret = useRef(null)
  const followAnswer = useRef(true)
  const { messages, loading, error, retryStatus, references, addReference, removeReference, send, stop, clear } = chat
  const catalog = useMemo(() => referenceCatalog(), [])
  const contextSystem = context?.system
  const contextRegion = context?.region
  const partId = part?.id
  const partRegion = part?.region
  const currentView = useMemo(() => orderReferenceSuggestions(
    catalog,
    { system: contextSystem, region: contextRegion },
    partId == null ? null : { id: partId, region: partRegion },
  ), [catalog, contextSystem, contextRegion, partId, partRegion])
  const choices = useMemo(() => {
    const selected = new Set(references.map(referenceKey))
    return searchParts(currentView, referenceQuery)
      .filter((item) => !selected.has(referenceKey(item)))
      .slice(0, 60)
  }, [currentView, referenceQuery, references])

  const closePicker = useCallback((caret = pickerTrigger.current?.caret) => {
    if (caret != null) restoreCaret.current = caret
    pickerTrigger.current = null
    setPickerOpen(false)
    setReferenceQuery('')
    setActiveChoice(0)
  }, [])

  const openPicker = useCallback((trigger) => {
    pickerTrigger.current = trigger
    setReferenceQuery(trigger.query)
    setReferenceStatus(null)
    setActiveChoice(0)
    setPickerOpen(true)
  }, [])

  const describeReferenceOutcome = (result, label, truncated = false) => {
    if (result === 'duplicate') setReferenceStatus({ text: `${label} is already attached.`, visible: true })
    else if (result === 'limit') setReferenceStatus({ text: 'You can attach up to five anatomy references. Remove one to add another.', visible: true })
    else if (truncated) setReferenceStatus({ text: `500-character limit reached; ${label} attached above only.`, visible: true })
    else setReferenceStatus({ text: `${label} added.`, visible: false })
  }

  const selectReference = (reference) => {
    const result = addReference(reference)
    if (result === 'duplicate' || result === 'limit') {
      describeReferenceOutcome(result, reference.label)
      return
    }
    const trigger = pickerTrigger.current
    const token = referenceText(reference)
    if (trigger) {
      const { value, caret, truncated } = withInsertedReference(draft, token, trigger)
      setDraft(value)
      closePicker(caret)
      describeReferenceOutcome(result, reference.label, truncated)
      return
    }
    closePicker()
    describeReferenceOutcome(result, reference.label)
  }

  const attachRelated = (item) => {
    const target = validateFocusTarget(item.target)
    const reference = target && partReference(target, item.label)
    if (!reference) return
    const result = addReference(reference)
    if (result === 'duplicate' || result === 'limit') {
      describeReferenceOutcome(result, reference.label)
      return
    }
    const { value, truncated } = withInsertedReference(draft, referenceText(reference))
    if (value !== draft) setDraft(value)
    describeReferenceOutcome(result, reference.label, truncated)
  }

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      if (pickerOpenRef.current) { closePicker(); return }
      onClose()
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [open, onClose, closePicker])

  useEffect(() => {
    if (open) {
      panelWasOpen.current = true
      input.current?.focus({ preventScroll: true })
    } else if (panelWasOpen.current) {
      panelWasOpen.current = false
      const trigger = triggerRef.current
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [open, triggerRef])

  useEffect(() => {
    const element = transcript.current
    if (open && messages.length && element && followAnswer.current) {
      element.scrollTop = element.scrollHeight
    }
  }, [messages, open])

  useLayoutEffect(() => {
    pickerOpenRef.current = pickerOpen
  }, [pickerOpen])

  useLayoutEffect(() => {
    if (pickerOpen) {
      referenceSearch.current?.focus({ preventScroll: true })
      return
    }
    if (!open) return
    input.current?.focus({ preventScroll: true })
    if (restoreCaret.current != null) {
      const caret = restoreCaret.current
      restoreCaret.current = null
      input.current?.setSelectionRange(caret, caret)
    }
  }, [pickerOpen, open])

  useEffect(() => {
    referenceOptions.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [activeChoice, choices])

  const handleDraftChange = (event) => {
    const { value, selectionStart } = event.currentTarget
    setDraft(value)
    if (event.nativeEvent.isComposing) return
    const trigger = findReferenceTrigger(value, selectionStart)
    if (trigger) openPicker(trigger)
  }

  const handleCompositionEnd = (event) => {
    const { value, selectionStart } = event.currentTarget
    setDraft(value)
    const trigger = findReferenceTrigger(value, selectionStart)
    if (trigger) openPicker(trigger)
  }

  const submit = (event) => {
    event.preventDefault()
    if (loading || pickerOpen || !draft.trim()) return
    followAnswer.current = true
    send(draft)
    setDraft('')
    setReferenceStatus(null)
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
          <button type="button" onClick={() => { closePicker(); onClose() }} className="chat-icon-button" aria-label="Close chat and return to anatomy" title="Return to anatomy">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <div className="chat-context-row">
          <p className="chat-context"><span>{system === 'skeletal' ? 'Skeletal' : 'Muscular'}</span> · {contextLabel}</p>
          <button type="button" disabled={loading || !(messages.length || draft || references.length)} onClick={() => { clear(); setDraft(''); setReferenceStatus(null); closePicker() }} className="chat-text-button">Clear chat</button>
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
                : loading && open && message.role === 'assistant' && !message.complete
                  ? <>
                    <span className="chat-pending" aria-label="Looking through the anatomy sources"><span aria-hidden="true"><i /><i /><i /></span></span>
                    {retryStatus && <span className="chat-retry-status" role="status">{retryStatus}</span>}
                  </>
                  : null}
            </div>
            {message.role === 'user' && message.references?.length > 0 && <div className="chat-message-references" aria-label="Question references">{message.references.map((reference) => <span key={referenceKey(reference)}>{reference.label}</span>)}</div>}
            {message.complete && message.related?.length > 0 && <div className="chat-related-results" aria-label="Related anatomy structures">
              <p className="chat-eyebrow">Supported attachments</p>
              <ul>
                {message.related.map((item) => <li key={`${item.target.system}:${item.target.partId}`}>
                  <button type="button" className="chat-related-pill" onClick={() => {
                    const target = validateFocusTarget(item.target)
                    if (target) onFocus?.(target)
                  }} aria-label={`Show ${item.label} in viewer`}>
                    <span>{item.label}</span>
                    <small>Attachment · {item.sourceNumbers.map((number) => `[${number}]`).join(', ')}</small>
                  </button>
                  <button type="button" className="chat-related-attach" aria-label={`Attach ${item.label} to next question`} onClick={() => attachRelated(item)}>@ attach</button>
                </li>)}
              </ul>
            </div>}
            {message.complete && <MessageGroups message={message} catalog={catalog} onFocusGroup={onFocusGroup} />}
            {message.complete && message.sources?.length > 0 && (
              <div className="chat-sources">
                <p className="chat-eyebrow">Sources</p>
                <ul aria-label="Answer sources">
                  {message.sources.map((source) => {
                    const target = source.type === 'website' ? validateFocusTarget(source.target) : null
                    return <li key={source.number}>
                      {target ? <button type="button" onClick={() => onFocus?.(target)} className="chat-source-button">
                        <span className="chat-source-number">{source.number}</span>
                        {source.title.replace('Vesalius3D · ', '')}
                      </button> : source.type === 'website'
                        ? <span className="chat-source-button"><span className="chat-source-number">{source.number}</span>{source.title.replace('Vesalius3D · ', '')}</span>
                        : <a href={source.url} target="_blank" rel="noreferrer" className="chat-source-button"><span className="chat-source-number">{source.number}</span>{source.title}</a>}
                      {source.type !== 'website' && source.reference && (
                        <a href={source.reference.url} target="_blank" rel="noreferrer" className="chat-reference">Reference</a>
                      )}
                    </li>
                  })}
                </ul>
              </div>
            )}
            {message.complete && message.focus && (
              <button type="button" className="chat-text-button chat-show-again" onClick={() => {
                const target = validateFocusTarget(message.focus)
                if (target) onFocus?.(target)
              }}>Show again in viewer</button>
            )}
          </article>
        ))}
      </div>

      <p role="status" className="sr-only">{loading ? 'Vesalius is answering.' : messages.at(-1)?.role === 'assistant' ? messages.at(-1).content : ''}</p>
      <footer className="chat-composer viewer-scrollbar">
        {error && <p role="alert" className="chat-error">{error}</p>}
        {references.length > 0 && <div className="chat-reference-chips" aria-label="References for next question">{references.map((reference) => <span className="chat-reference-chip" key={referenceKey(reference)}>{reference.label}<button type="button" onClick={() => { removeReference(reference); setReferenceStatus({ text: `${reference.label} removed.`, visible: false }) }} aria-label={`Remove ${reference.label}`}>×</button></span>)}</div>}
        {referenceStatus?.text && <p role="status" className={referenceStatus.visible ? 'chat-reference-status' : 'sr-only'}>{referenceStatus.text}</p>}
        {pickerOpen && open && <section className="chat-reference-picker" aria-label="Add an anatomy reference">
          <div className="chat-reference-picker-head"><strong>Reference anatomy</strong><button type="button" className="chat-text-button" onClick={() => closePicker()}>Cancel</button></div>
          <input
            ref={referenceSearch}
            role="combobox"
            aria-label="Search anatomy references"
            aria-autocomplete="list"
            aria-expanded="true"
            aria-controls={pickerListId}
            aria-activedescendant={choices[activeChoice] ? `${pickerListId}-option-${activeChoice}` : undefined}
            value={referenceQuery}
            onChange={(event) => { setReferenceQuery(event.target.value); setActiveChoice(0) }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault()
                if (choices.length) setActiveChoice((index) => (index + (event.key === 'ArrowDown' ? 1 : choices.length - 1)) % choices.length)
              } else if (event.key === 'Enter') {
                event.preventDefault()
                if (choices.length) selectReference(choices[Math.min(activeChoice, choices.length - 1)])
              }
            }}
            placeholder="Search models, regions, or parts"
          />
          <div ref={referenceOptions} id={pickerListId} role="listbox" aria-label="Anatomy references" className="chat-reference-options">
            {choices.map((reference, index) => <button
              key={referenceKey(reference)}
              id={`${pickerListId}-option-${index}`}
              type="button"
              role="option"
              aria-selected={activeChoice === index}
              disabled={references.length >= 5}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => selectReference(reference)}
            ><span>{reference.label}</span><small>{reference.kind}</small></button>)}
            {!choices.length && <p role="status">No matching references.</p>}
          </div>
          {references.length >= 5 && <p className="chat-reference-limit">Remove a reference to add another.</p>}
        </section>}
        <p className="chat-reference-hint">Type @ to reference anatomy.</p>
        <details className="chat-privacy">
          <summary>Privacy &amp; study limits</summary>
          <p>Avoid personal details. Your current question and attached anatomy references go to Gemini’s free service and may be reviewed or used to improve Google products. Answers may be wrong. Educational anatomy only; no personal medical assessment or recommendations.</p>
        </details>
        <form onSubmit={submit}>
          <label htmlFor={panelId + '-question'} className="sr-only">Your question</label>
          <div className="chat-input-pill">
            <textarea
              ref={input}
              id={panelId + '-question'}
              value={draft}
              onChange={handleDraftChange}
              onCompositionEnd={handleCompositionEnd}
              maxLength={500}
              rows={1}
              placeholder="Ask Vesalius"
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && !pickerOpen) submit(event)
              }}
            />
            {loading
              ? <button type="button" onClick={stop} className="chat-send-button" aria-label="Stop answer" title="Stop answer"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" /></svg></button>
              : <button type="submit" disabled={!draft.trim() || pickerOpen} className="chat-send-button" aria-label="Send question" title="Send question"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m21 3-6 18-4-8-8-4 18-6Z" /><path d="m11 13 10-10" /></svg></button>}
          </div>
        </form>
      </footer>
    </section>
  )
}
