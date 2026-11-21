import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { partById, partsOf } from '../../utils/parts'
import { searchParts } from '../../utils/searchParts'
import './notes.css'

const GEOMETRY_KEY = 'vesalius-notes:geometry'
const MARGIN = 12
const MIN_WIDTH = 440
const MIN_HEIGHT = 380
const DEFAULT_WIDTH = 620
const DEFAULT_HEIGHT = 580

function clamp(value, minimum, maximum) {
  return Math.min(Math.max(value, minimum), maximum)
}

function fitGeometry(value) {
  const widthLimit = Math.max(220, window.innerWidth - MARGIN * 2)
  const heightLimit = Math.max(180, window.innerHeight - MARGIN * 2)
  const width = clamp(value.width, Math.min(MIN_WIDTH, widthLimit), widthLimit)
  const height = clamp(value.height, Math.min(MIN_HEIGHT, heightLimit), heightLimit)
  return {
    x: clamp(value.x, MARGIN, Math.max(MARGIN, window.innerWidth - width - MARGIN)),
    y: clamp(value.y, MARGIN, Math.max(MARGIN, window.innerHeight - height - MARGIN)),
    width,
    height,
  }
}

function readGeometry() {
  try {
    const value = JSON.parse(localStorage.getItem(GEOMETRY_KEY))
    if ([value?.x, value?.y, value?.width, value?.height].every(Number.isFinite)) return value
  } catch { /* Invalid or unavailable saved layout falls back to a centered window. */ }
  return null
}

function writeGeometry(value) {
  try { localStorage.setItem(GEOMETRY_KEY, JSON.stringify(value)) } catch { /* Layout persistence is optional. */ }
}

function icon(name) {
  const paths = {
    notebook: <><path d="M6 3h9l3 3v15H6z" /><path d="M14 3v4h4M9 11h6m-6 4h6" /></>,
    list: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></>,
    add: <><path d="M12 5v14M5 12h14" /></>,
    save: <><path d="M5 3h12l4 4v14H3V3z" /><path d="M7 3v6h10V3M7 21v-7h10v7" /></>,
    minimize: <path d="M5 12h14" />,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
    focus: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3m0 14v3M2 12h3m14 0h3" /></>,
    remove: <path d="M5 12h14" />,
    resize: <path d="M8 21h13V8M21 8 8 21m6-13h7" />,
    center: <><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3" /><path d="M8 8h8v8H8z" /></>,
    reset: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  }
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function formatDate(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value))
}

function ReferencePicker({ currentSystem, currentRegion, currentPart, references, onAdd, onClose }) {
  const [system, setSystem] = useState(currentSystem)
  const [region, setRegion] = useState(currentRegion ?? 'head-and-neck')
  const [query, setQuery] = useState('')
  const searchId = useId()
  const selectedKey = (part) => `${system}:${part.id}`
  const list = searchParts(partsOf(system, region, false), query)
  const quickPart = currentPart && partById(currentSystem, currentPart.id)
  const alreadyAdded = (partSystem, partId) => references.some((item) => item.system === partSystem && item.partId === partId)

  const addPart = (partSystem, part) => {
    onAdd({ system: partSystem, partId: part.id, regionId: part.region, label: part.label })
  }

  return (
    <section className="notebook-picker" aria-labelledby="notebook-picker-title">
      <header className="notebook-picker-header">
        <div>
          <p className="notebook-eyebrow">Anatomy links</p>
          <h3 id="notebook-picker-title">Reference a part</h3>
        </div>
        <button type="button" className="notebook-icon-button" aria-label="Close part picker" onClick={onClose}>{icon('close')}</button>
      </header>
      {quickPart && (
        <button type="button" className="notebook-quick-reference" disabled={alreadyAdded(currentSystem, quickPart.id)} onClick={() => addPart(currentSystem, quickPart)}>
          {icon('focus')}<span>Add current part: {quickPart.label}</span>{alreadyAdded(currentSystem, quickPart.id) ? 'Added' : icon('add')}
        </button>
      )}
      <div className="notebook-picker-filters">
        <div className="notebook-system-tabs" aria-label="Anatomy system">
          {['skeletal', 'muscular'].map((item) => <button key={item} type="button" aria-pressed={system === item} onClick={() => { setSystem(item); setRegion(item === currentSystem ? currentRegion ?? 'head-and-neck' : 'head-and-neck') }}>{item}</button>)}
        </div>
        <label className="sr-only" htmlFor={`${searchId}-region`}>Body region</label>
        <select id={`${searchId}-region`} value={region} onChange={(event) => setRegion(event.target.value)}>
          <option value="head-and-neck">Head &amp; Neck</option>
          <option value="chest-and-upper-back">Chest &amp; Upper Back</option>
          <option value="abdomen-and-lower-back">Abdomen &amp; Lower Back</option>
          <option value="arm-and-hand">Arm &amp; Hand</option>
          <option value="leg-and-foot">Leg &amp; Foot</option>
        </select>
      </div>
      <label className="notebook-search">
        {icon('search')}
        <span className="sr-only">Search parts</span>
        <input id={searchId} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search parts" />
      </label>
      <ul className="notebook-part-results viewer-scrollbar" aria-label="Matching anatomy parts">
        {list.map((part) => {
          const added = alreadyAdded(system, part.id)
          return <li key={selectedKey(part)}><button type="button" disabled={added} onClick={() => addPart(system, part)}><span>{part.label}</span><span>{added ? 'Added' : icon('add')}</span></button></li>
        })}
        {!list.length && <li className="notebook-no-results">No parts match “{query.trim()}”.</li>}
      </ul>
    </section>
  )
}

function NoteList({ notes, activeNote, loading, error, onSelect, onCreate, onDelete, onClose, onRetry }) {
  const [deleting, setDeleting] = useState(null)
  return (
    <section className="notebook-note-list" aria-labelledby="notebook-list-title">
      <header className="notebook-note-list-header">
        <div><p className="notebook-eyebrow">Study notes</p><h3 id="notebook-list-title">All notes</h3></div>
        <button type="button" className="notebook-icon-button" aria-label="Close notes list" onClick={onClose}>{icon('close')}</button>
      </header>
      {error && <p className="notebook-inline-error" role="alert">{error} <button type="button" onClick={onRetry}>Retry</button></p>}
      <div className="notebook-note-list-scroll viewer-scrollbar">
        {notes.map((note) => (
          <article className="notebook-note-row" data-active={note.id === activeNote?.id} key={note.id}>
            {deleting === note.id ? (
              <div className="notebook-delete-confirm" role="group" aria-label={`Delete ${note.title}`}>
                <span>Delete this note?</span>
                <button type="button" disabled={loading} onClick={async () => { if (await onDelete(note.id)) setDeleting(null) }}>Delete note</button>
                <button type="button" onClick={() => setDeleting(null)}>Cancel</button>
              </div>
            ) : (
              <>
                <button type="button" className="notebook-note-select" aria-current={note.id === activeNote?.id ? 'true' : undefined} onClick={() => onSelect(note.id)}>
                  <span className="notebook-note-name">{note.title || 'Untitled note'}</span>
                  <span className="notebook-note-meta"><span>{icon('clock')}{formatDate(note.updatedAt)}</span><span>{note.referenceCount} references</span></span>
                </button>
                <button type="button" className="notebook-delete-button" aria-label={`Delete ${note.title}`} onClick={() => setDeleting(note.id)}>{icon('remove')}</button>
              </>
            )}
          </article>
        ))}
        {!notes.length && !loading && <p className="notebook-list-empty">No saved notes yet.</p>}
        {loading && <p className="notebook-list-empty" role="status">Loading notes…</p>}
      </div>
      <button type="button" className="notebook-primary-action" disabled={loading} onClick={onCreate}>{icon('add')}<span>New note</span></button>
    </section>
  )
}

export default function NotebookWindow({ open, onClose, triggerRef, notes, system, region, part, onFocusPart, otherDialogOpen = false, minimized, onMinimizedChange }) {
  const dialogRef = useRef(null)
  const surfaceRef = useRef(null)
  const dragHandleRef = useRef(null)
  const titleRef = useRef(null)
  const closeRef = useRef(null)
  const pointerRef = useRef(null)
  const [desktop, setDesktop] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const dialogId = useId()
  const geometryRef = useRef(null)
  const returnFocusRef = useRef(true)

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1100px) and (pointer: fine)')
    const update = () => setDesktop(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  const applyGeometry = useCallback((value, persist = true) => {
    const next = fitGeometry(value)
    geometryRef.current = next
    const dialog = dialogRef.current
    if (dialog && desktop) {
      dialog.style.width = `${next.width}px`
      dialog.style.height = `${next.height}px`
      dialog.style.transform = `translate3d(${next.x}px, ${next.y}px, 0)`
    }
    if (persist) writeGeometry(next)
    return next
  }, [desktop])

  const initialGeometry = useCallback(() => {
    const saved = geometryRef.current ?? readGeometry()
    if (saved) return fitGeometry(saved)
    const width = Math.min(DEFAULT_WIDTH, Math.max(MIN_WIDTH, window.innerWidth - MARGIN * 2))
    const height = Math.min(DEFAULT_HEIGHT, Math.max(MIN_HEIGHT, window.innerHeight - MARGIN * 2))
    const viewer = document.querySelector('[data-viewer-page] .explore-viewer')?.getBoundingClientRect()
    const center = viewer && viewer.width > 0
      ? { x: viewer.left + (viewer.width - width) / 2, y: viewer.top + (viewer.height - height) / 2 }
      : { x: (window.innerWidth - width) / 2, y: (window.innerHeight - height) / 2 }
    return fitGeometry({ ...center, width, height })
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return undefined
    let closeTimer
    let frame
    if (open) {
      const mode = desktop ? 'desktop' : 'mobile'
      if (!desktop) {
        dialog.style.removeProperty('width')
        dialog.style.removeProperty('height')
        dialog.style.removeProperty('transform')
        dialog.style.removeProperty('transition')
      }
      if (dialog.open && dialog.dataset.mode !== mode) dialog.close()
      if (!dialog.open) {
        if (desktop) dialog.show()
        else dialog.showModal()
        dialog.dataset.mode = mode
      }
      if (desktop) applyGeometry(initialGeometry())
      frame = requestAnimationFrame(() => {
        dialog.dataset.state = 'open'
        closeRef.current?.focus({ preventScroll: true })
      })
    } else if (dialog.open) {
      dialog.dataset.state = 'closed'
      closeTimer = window.setTimeout(() => {
        if (dialog.open) dialog.close()
        dialog.dataset.mode = ''
        if (returnFocusRef.current && !otherDialogOpen) triggerRef?.current?.focus({ preventScroll: true })
        returnFocusRef.current = true
      }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 150)
    }
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(closeTimer)
    }
  }, [open, desktop, triggerRef, otherDialogOpen, applyGeometry, initialGeometry])

  useEffect(() => {
    if (!desktop && minimized) onMinimizedChange(false)
  }, [desktop, minimized, onMinimizedChange])

  const loadNotes = notes.load
  useEffect(() => {
    if (open) void loadNotes()
  }, [open, loadNotes])

  useEffect(() => {
    if (!open || !desktop) return undefined
    const onResize = () => {
      applyGeometry(geometryRef.current ?? initialGeometry())
      if (minimized && dialogRef.current) dialogRef.current.style.height = '72px'
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [open, desktop, minimized, applyGeometry, initialGeometry])

  const flushNotes = notes.flush
  const close = useCallback(async (restoreFocus = true) => {
    if (!await flushNotes()) return false
    returnFocusRef.current = restoreFocus
    onClose()
    return true
  }, [flushNotes, onClose])

  const startPointer = (event, mode) => {
    if (!desktop || event.button !== 0 || minimized) return
    event.preventDefault()
    const current = geometryRef.current ?? initialGeometry()
    pointerRef.current = { mode, id: event.pointerId, x: event.clientX, y: event.clientY, geometry: current }
    event.currentTarget.setPointerCapture(event.pointerId)
    if (dialogRef.current) dialogRef.current.style.transition = 'none'
    surfaceRef.current?.setAttribute('data-manipulating', 'true')
  }

  const movePointer = (event) => {
    const state = pointerRef.current
    if (!state || state.id !== event.pointerId) return
    event.preventDefault()
    const dx = event.clientX - state.x
    const dy = event.clientY - state.y
    let next
    if (state.mode === 'move') {
      const x = state.geometry.x + dx
      const y = state.geometry.y + dy
      const maxX = window.innerWidth - state.geometry.width - MARGIN
      const maxY = window.innerHeight - state.geometry.height - MARGIN
      const resistant = (value, minimum, maximum) => value < minimum ? minimum + (value - minimum) * 0.25 : value > maximum ? maximum + (value - maximum) * 0.25 : value
      next = { ...state.geometry, x: resistant(x, MARGIN, maxX), y: resistant(y, MARGIN, maxY) }
    } else {
      const maxWidth = window.innerWidth - state.geometry.x - MARGIN
      const maxHeight = window.innerHeight - state.geometry.y - MARGIN
      next = {
        ...state.geometry,
        width: clamp(state.geometry.width + dx, Math.min(MIN_WIDTH, maxWidth), maxWidth),
        height: clamp(state.geometry.height + dy, Math.min(MIN_HEIGHT, maxHeight), maxHeight),
      }
    }
    const dialog = dialogRef.current
    if (!dialog) return
    if (state.mode === 'move') dialog.style.transform = `translate3d(${next.x}px, ${next.y}px, 0)`
    else {
      dialog.style.width = `${next.width}px`
      dialog.style.height = `${next.height}px`
    }
    geometryRef.current = next
  }

  const endPointer = (event) => {
    const state = pointerRef.current
    if (!state || state.id !== event.pointerId) return
    pointerRef.current = null
    const dialog = dialogRef.current
    if (dialog) {
      dialog.style.transition = state.mode === 'move' ? 'transform 160ms cubic-bezier(.22,1,.36,1)' : 'width 160ms cubic-bezier(.22,1,.36,1), height 160ms cubic-bezier(.22,1,.36,1)'
    }
    surfaceRef.current?.removeAttribute('data-manipulating')
    applyGeometry(geometryRef.current ?? state.geometry)
    window.setTimeout(() => { if (dialog) dialog.style.transition = '' }, 170)
  }

  const keyboardGeometry = (event, mode) => {
    if (!desktop || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    const step = event.shiftKey ? 4 : 16
    const current = geometryRef.current ?? initialGeometry()
    if (mode === 'move') {
      applyGeometry({
        ...current,
        x: current.x + (event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0),
        y: current.y + (event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0),
      })
    } else {
      applyGeometry({
        ...current,
        width: current.width + (event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0),
        height: current.height + (event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0),
      })
    }
  }

  const center = () => {
    const current = geometryRef.current ?? initialGeometry()
    const viewer = document.querySelector('[data-viewer-page] .explore-viewer')?.getBoundingClientRect()
    const origin = viewer && viewer.width > 0 ? viewer : { left: 0, top: 0, width: innerWidth, height: innerHeight }
    applyGeometry({ ...current, x: origin.left + (origin.width - current.width) / 2, y: origin.top + (origin.height - current.height) / 2 })
  }

  const resetSize = () => {
    const width = Math.min(DEFAULT_WIDTH, window.innerWidth - MARGIN * 2)
    const height = Math.min(DEFAULT_HEIGHT, window.innerHeight - MARGIN * 2)
    const current = geometryRef.current ?? initialGeometry()
    applyGeometry({ ...current, width, height })
  }

  const setMinimizedState = (value) => {
    onMinimizedChange(value)
    const dialog = dialogRef.current
    const current = geometryRef.current
    if (dialog && desktop && current) {
      dialog.style.transition = 'height 200ms cubic-bezier(.22,1,.36,1)'
      dialog.style.height = `${value ? 72 : current.height}px`
      window.setTimeout(() => { if (dialog) dialog.style.transition = '' }, 210)
    }
  }

  const focusPart = async (reference) => {
    if (!desktop && !await close(false)) return
    const partData = partById(reference.system, reference.partId)
    if (partData) onFocusPart({ system: reference.system, region: partData.region, partId: reference.partId })
  }

  const saveLabel = notes.saveStatus === 'saving' ? 'Saving…'
    : notes.saveStatus === 'saved' ? 'Saved'
      : notes.saveStatus === 'error' ? 'Couldn’t save'
        : 'Unsaved'
  const titleId = `${dialogId}-title`

  return (
    <dialog
      ref={dialogRef}
      id="my-notes-dialog"
      className="notebook-dialog"
      data-state="closed"
      data-minimized={minimized}
      aria-modal={desktop ? 'false' : 'true'}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); void close(true) }}
    >
      <section ref={surfaceRef} className="notebook-surface" data-minimized={minimized}>
        <header className="notebook-header">
          <div ref={dragHandleRef} className="notebook-heading-drag" role={desktop ? 'group' : undefined} tabIndex={desktop ? 0 : undefined}
            aria-label={desktop ? 'Move notebook. Use arrow keys to move; hold Shift for smaller steps.' : undefined}
            onPointerDown={(event) => startPointer(event, 'move')} onPointerMove={movePointer} onPointerUp={endPointer} onPointerCancel={endPointer} onKeyDown={(event) => keyboardGeometry(event, 'move')}>
            <span className="notebook-mark">{icon('notebook')}</span>
            <span className="notebook-heading-copy"><span className="notebook-eyebrow">Study notes</span><h2 id={titleId}>My notes</h2></span>
          </div>
          <div className="notebook-header-actions">
            <button type="button" className="notebook-icon-button" aria-label="All notes" aria-expanded={notes.listOpen} aria-controls={`${dialogId}-list`} onClick={() => { setPickerOpen(false); notes.setListOpen(!notes.listOpen) }}>{icon('list')}</button>
            <button type="button" className="notebook-icon-button" aria-label="New note" title="New note" disabled={notes.loading} onClick={() => { setPickerOpen(false); void notes.createNote() }}>{icon('add')}</button>
            <span className={`notebook-save-status notebook-save-status--${notes.saveStatus}`} role="status">{saveLabel}</span>
            {notes.saveStatus === 'error'
              ? <button type="button" className="notebook-icon-button" aria-label="Retry saving note" title="Retry save" onClick={() => void notes.retry()}>{icon('save')}</button>
              : <button type="button" className="notebook-icon-button" aria-label="Save note now" title="Save now" disabled={!notes.activeNote || notes.saveStatus === 'saved' || notes.saveStatus === 'saving'} onClick={() => void notes.flush()}>{icon('save')}</button>}
            {desktop && <details className="notebook-window-menu" open={menuOpen} onToggle={(event) => setMenuOpen(event.currentTarget.open)}>
              <summary aria-label="Notebook window options" title="Window options">{icon('more')}</summary>
              <div className="notebook-window-menu-content">
                <button type="button" onClick={() => { center(); setMenuOpen(false) }}>{icon('center')}Center window</button>
                <button type="button" onClick={() => { resetSize(); setMenuOpen(false) }}>{icon('reset')}Reset size</button>
              </div>
            </details>}
            {desktop && <button type="button" className="notebook-icon-button" aria-label={minimized ? 'Restore notebook' : 'Minimize notebook'} title={minimized ? 'Restore' : 'Minimize'} onClick={() => setMinimizedState(!minimized)}>{icon('minimize')}</button>}
            <button ref={closeRef} type="button" className="notebook-icon-button" aria-label="Close My notes" title="Close" onClick={() => void close(true)}>{icon('close')}</button>
          </div>
        </header>

        {notes.error && notes.saveStatus !== 'error' && <p className="notebook-inline-error" role="alert">{notes.error}</p>}
        {notes.error && notes.saveStatus === 'error' && <p className="notebook-inline-error" role="alert">{notes.error} <button type="button" onClick={() => void notes.retry()}>Retry</button></p>}

        <div className="notebook-content" inert={minimized || notes.listOpen || pickerOpen}>
          {notes.loading && !notes.activeNote ? <div className="notebook-empty" role="status">Loading your notes…</div>
            : notes.activeNote ? <>
              <label className="sr-only" htmlFor={`${dialogId}-note-title`}>Note title</label>
              <input ref={titleRef} id={`${dialogId}-note-title`} className="notebook-title-input" value={notes.activeNote.title} maxLength={120} onChange={(event) => notes.edit({ title: event.target.value })} />
              <label className="sr-only" htmlFor={`${dialogId}-note-body`}>Note body</label>
              <textarea id={`${dialogId}-note-body`} className="notebook-body-input viewer-scrollbar" value={notes.activeNote.body} maxLength={20000} onChange={(event) => notes.edit({ body: event.target.value })} placeholder="Write what you want to remember…" />
              <section className="notebook-references" aria-labelledby={`${dialogId}-references-title`}>
                <div className="notebook-references-heading"><h3 id={`${dialogId}-references-title`}>Referenced parts</h3><button type="button" className="notebook-reference-add" disabled={notes.activeNote.references.length >= 20} onClick={() => { notes.setListOpen(false); setPickerOpen(true) }}>{icon('add')}Reference part</button></div>
                <div className="notebook-reference-chips">
                  {notes.activeNote.references.map((reference) => <span className="notebook-reference-chip" key={`${reference.system}:${reference.partId}`}>
                    <button type="button" className="notebook-reference-focus" onClick={() => void focusPart(reference)}>{reference.label}</button>
                    <button type="button" className="notebook-reference-remove" aria-label={`Remove ${reference.label}`} onClick={() => notes.toggleReference(reference)}>{icon('close')}</button>
                  </span>)}
                  {!notes.activeNote.references.length && <p className="notebook-no-references">Link anatomy parts to keep these notes close to what you are studying.</p>}
                </div>
              </section>
            </> : <div className="notebook-empty">
              <span className="notebook-empty-mark">{icon('notebook')}</span>
              <h3>{notes.error ? 'Notes are unavailable' : 'Start your first note'}</h3>
              <p>{notes.error ? 'Check your connection and retry. Your notes stay private to this browser.' : 'Capture anatomy details, then link the structures you are studying.'}</p>
              {notes.error ? <button type="button" className="notebook-primary-action" onClick={() => void notes.refresh()}>Retry</button> : <button type="button" className="notebook-primary-action" onClick={() => void notes.createNote()}>{icon('add')}Create note</button>}
            </div>}
        </div>

        {notes.listOpen && <div id={`${dialogId}-list`} className="notebook-overlay-panel"><NoteList notes={notes.notes} activeNote={notes.activeNote} loading={notes.loading} error={notes.error} onSelect={notes.selectNote} onCreate={notes.createNote} onDelete={notes.deleteNote} onClose={() => notes.setListOpen(false)} onRetry={notes.refresh} /></div>}
        {pickerOpen && notes.activeNote && <div className="notebook-overlay-panel"><ReferencePicker currentSystem={system} currentRegion={region} currentPart={part} references={notes.activeNote.references} onAdd={(reference) => notes.toggleReference(reference)} onClose={() => setPickerOpen(false)} /></div>}

        {desktop && !minimized && <button type="button" className="notebook-resize-handle" aria-label="Resize notebook. Use arrow keys to resize; hold Shift for smaller steps." title="Resize notebook" onPointerDown={(event) => startPointer(event, 'resize')} onPointerMove={movePointer} onPointerUp={endPointer} onPointerCancel={endPointer} onKeyDown={(event) => keyboardGeometry(event, 'resize')}>{icon('resize')}</button>}
      </section>
    </dialog>
  )
}
