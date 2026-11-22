import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { partById } from '../../utils/parts'
import PenIcon from '../ui/PenIcon'
import NoteBodyEditor from './NoteBodyEditor'
import './notes.css'

const GEOMETRY_KEY = 'vesalius-notes:geometry'
const MARGIN = 12
const MIN_WIDTH = 320
const MIN_HEIGHT = 300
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

function fitMinimizedGeometry(value) {
  const width = Math.min(MIN_WIDTH, Math.max(220, window.innerWidth - MARGIN * 2))
  const height = 72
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
    list: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></>,
    add: <><path d="M12 5v14M5 12h14" /></>,
    save: <><path d="M5 3h12l4 4v14H3V3z" /><path d="M7 3v6h10V3M7 21v-7h10v7" /></>,
    minimize: <path d="M5 12h14" />,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    remove: <path d="M5 12h14" />,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  }
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function formatDate(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value))
}

function NoteList({ notes, activeNote, loading, error, onSelect, onCreate, onDelete, onRetry }) {
  const [deleting, setDeleting] = useState(null)
  return (
    <section className="notebook-note-list" aria-labelledby="notebook-list-title">
      <header className="notebook-note-list-header">
        <h3 id="notebook-list-title">All notes</h3>
      </header>
      {error && <p className="notebook-inline-error" role="alert">{error} <button type="button" onClick={onRetry}>Retry</button></p>}
      <div className="notebook-note-list-scroll viewer-scrollbar">
        {notes.map((note) => (
          <article className="notebook-note-row" data-active={note.id === activeNote?.id} key={note.id}>
            {deleting === note.id ? (
              <div className="notebook-delete-confirm" role="group" aria-label={`Delete ${note.title}`}>
                <button type="button" disabled={loading} onClick={async () => { if (await onDelete(note.id)) setDeleting(null) }}>Delete Note?</button>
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
  const menuButtonRef = useRef(null)
  const menuRef = useRef(null)
  const closeRef = useRef(null)
  const pointerRef = useRef(null)
  const [floating, setFloating] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const dialogId = useId()
  const geometryRef = useRef(null)
  const minimizedRef = useRef(minimized)
  const returnFocusRef = useRef(true)

  useEffect(() => {
    minimizedRef.current = minimized
  }, [minimized])

  useEffect(() => {
    const media = window.matchMedia('(min-width: 640px)')
    const update = () => setFloating(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  const applyGeometry = useCallback((value, persist = true) => {
    const next = fitGeometry(value)
    geometryRef.current = next
    const dialog = dialogRef.current
    if (dialog && floating) {
      const visible = minimizedRef.current ? fitMinimizedGeometry(next) : next
      dialog.style.width = visible.width + 'px'
      dialog.style.height = visible.height + 'px'
      dialog.style.transform = `translate3d(${visible.x}px, ${visible.y}px, 0)`
    }
    if (persist) writeGeometry(next)
    return next
  }, [floating])

  const initialGeometry = useCallback(() => {
    const saved = geometryRef.current ?? readGeometry()
    if (saved) return fitGeometry(saved)
    const width = Math.min(DEFAULT_WIDTH, Math.max(MIN_WIDTH, window.innerWidth - MARGIN * 2))
    const height = Math.min(DEFAULT_HEIGHT, Math.max(MIN_HEIGHT, window.innerHeight - MARGIN * 2))
    const viewer = document.querySelector('[data-viewer-page] .explore-viewer-stage')?.getBoundingClientRect()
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
      const mode = floating ? 'floating' : 'modal'
      if (!floating) {
        dialog.style.removeProperty('width')
        dialog.style.removeProperty('height')
        dialog.style.removeProperty('transform')
        dialog.style.removeProperty('transition')
      }
      if (dialog.open && dialog.dataset.mode !== mode) dialog.close()
      if (!dialog.open) {
        if (floating) dialog.show()
        else dialog.showModal()
        dialog.dataset.mode = mode
      }
      if (floating) applyGeometry(initialGeometry())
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
  }, [open, floating, triggerRef, otherDialogOpen, applyGeometry, initialGeometry])

  useEffect(() => {
    if (!floating && minimized) onMinimizedChange(false)
  }, [floating, minimized, onMinimizedChange])

  const loadNotes = notes.load
  useEffect(() => {
    if (open) void loadNotes()
  }, [open, loadNotes])

  useEffect(() => {
    if (!open || !floating) return undefined
    const onResize = () => {
      applyGeometry(geometryRef.current ?? initialGeometry())
      if (minimized && dialogRef.current) dialogRef.current.style.height = '72px'
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [open, floating, minimized, applyGeometry, initialGeometry])

  useEffect(() => {
    if (!menuOpen) return undefined
    const onPointerDown = (event) => {
      if (!menuRef.current?.contains(event.target)) setMenuOpen(false)
    }
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      setMenuOpen(false)
      menuButtonRef.current?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [menuOpen])

  const flushNotes = notes.flush
  const close = useCallback(async (restoreFocus = true) => {
    if (!await flushNotes()) return false
    returnFocusRef.current = restoreFocus
    setMenuOpen(false)
    onClose()
    return true
  }, [flushNotes, onClose])

  const startPointer = (event, mode) => {
    if (!floating || event.button !== 0) return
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
    if (!floating || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return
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

  const setMinimizedState = (value) => {
    onMinimizedChange(value)
    minimizedRef.current = value
    const dialog = dialogRef.current
    const current = geometryRef.current
    if (dialog && floating && current) {
      const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? '0ms' : '200ms'
      dialog.style.transition = 'width ' + duration + ' cubic-bezier(.22,1,.36,1), height ' + duration + ' cubic-bezier(.22,1,.36,1)'
      if (value) {
        const compact = fitMinimizedGeometry(current)
        dialog.style.width = compact.width + 'px'
        dialog.style.height = compact.height + 'px'
        dialog.style.transform = `translate3d(${compact.x}px, ${compact.y}px, 0)`
      } else {
        applyGeometry(current)
      }
      window.setTimeout(() => { if (dialog) dialog.style.transition = '' }, duration === '0ms' ? 0 : 210)
    }
  }

  const focusPart = async (reference) => {
    if (!floating && !await close(false)) return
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
      aria-modal={floating ? 'false' : 'true'}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); void close(true) }}
    >
      <section ref={surfaceRef} className="notebook-surface" data-minimized={minimized}>
        <header className="notebook-header">
          {floating && <button type="button" className="notebook-drag-handle" aria-label="Move notebook. Use arrow keys to move; hold Shift for smaller steps."
            onPointerDown={(event) => startPointer(event, 'move')} onPointerMove={movePointer} onPointerUp={endPointer} onPointerCancel={endPointer} onKeyDown={(event) => keyboardGeometry(event, 'move')}>
            <span className="notebook-drag-line" aria-hidden="true" />
          </button>}
          <div className="notebook-header-brand">
            <span className="notebook-header-pen"><PenIcon size={24} /></span>
            <h2 id={titleId} className="notebook-study-title">Study notes</h2>
          </div>
          <div className="notebook-header-actions">
            <button type="button" className="notebook-icon-button notebook-optional-action" aria-label="All notes" aria-expanded={notes.listOpen} aria-controls={dialogId + '-list'} onClick={() => notes.setListOpen(!notes.listOpen)}>{icon('list')}</button>
            <button type="button" className="notebook-icon-button notebook-optional-action" aria-label="New note" title="New note" disabled={notes.loading} onClick={() => void notes.createNote()}>{icon('add')}</button>
            <span className={'notebook-save-status notebook-optional-action notebook-save-status--' + notes.saveStatus} role="status">{saveLabel}</span>
            {notes.saveStatus === 'error'
              ? <button type="button" className="notebook-icon-button notebook-optional-action" aria-label="Retry saving note" title="Retry save" onClick={() => void notes.retry()}>{icon('save')}</button>
              : <button type="button" className="notebook-icon-button notebook-optional-action" aria-label="Save note now" title="Save now" disabled={!notes.activeNote || notes.saveStatus === 'saved' || notes.saveStatus === 'saving'} onClick={() => void notes.flush()}>{icon('save')}</button>}
            <details ref={menuRef} className="notebook-window-menu" open={menuOpen} onToggle={(event) => setMenuOpen(event.currentTarget.open)}>
              <summary ref={menuButtonRef} aria-label="More notebook actions" title="More actions">{icon('more')}</summary>
              <div className="notebook-window-menu-content" aria-label="Notebook actions">
                <button type="button" onClick={() => { notes.setListOpen(!notes.listOpen); setMenuOpen(false) }}>{icon('list')}{notes.listOpen ? 'Back to note' : 'All notes'}</button>
                <button type="button" disabled={notes.loading} onClick={() => { setMenuOpen(false); void notes.createNote() }}>{icon('add')}New note</button>
                <button type="button" disabled={!notes.activeNote || notes.saveStatus === 'saved' || notes.saveStatus === 'saving'} onClick={() => { setMenuOpen(false); void (notes.saveStatus === 'error' ? notes.retry() : notes.flush()) }}>{icon('save')}{notes.saveStatus === 'error' ? 'Retry save' : 'Save now'}</button>
              </div>
            </details>
            {floating && <button type="button" className="notebook-icon-button" aria-label={minimized ? 'Restore notebook' : 'Minimize notebook'} title={minimized ? 'Restore' : 'Minimize'} onClick={() => setMinimizedState(!minimized)}>{icon('minimize')}</button>}
            <button ref={closeRef} type="button" className="notebook-icon-button notebook-close-button" aria-label="Close notebook" title="Close" onClick={() => void close(true)}>{icon('close')}</button>
          </div>
        </header>

        {notes.error && notes.saveStatus !== 'error' && <p className="notebook-inline-error" role="alert">{notes.error}</p>}
        {notes.error && notes.saveStatus === 'error' && <p className="notebook-inline-error" role="alert">{notes.error} <button type="button" onClick={() => void notes.retry()}>Retry</button></p>}

        <div className="notebook-content" inert={minimized || notes.listOpen}>
          {notes.loading && !notes.activeNote ? <div className="notebook-empty" role="status">Loading your notes…</div>
            : notes.activeNote ? <>
              <label className="sr-only" htmlFor={`${dialogId}-note-title`}>Note title</label>
              <input id={dialogId + '-note-title'} className="notebook-title-input" value={notes.activeNote.title === 'Untitled note' ? '' : notes.activeNote.title} placeholder="Untitled note" maxLength={120} onChange={(event) => notes.edit({ title: event.target.value })} />
              <NoteBodyEditor
                id={dialogId + '-note-body'}
                body={notes.activeNote.body}
                currentSystem={system}
                currentRegion={region}
                currentPart={part}
                disabled={notes.loading || minimized || notes.listOpen}
                onChange={notes.edit}
                onFocusPart={focusPart}
              />
            </> : <div className="notebook-empty">
              <span className="notebook-empty-mark"><PenIcon size={28} /></span>
              <h3>{notes.error ? 'Notes are unavailable' : 'Start your first note'}</h3>
              <p>{notes.error ? 'Check your connection and retry. Your notes stay private to this browser.' : 'Capture anatomy details, then type @ to link a structure you are studying.'}</p>
              {notes.error ? <button type="button" className="notebook-primary-action" onClick={() => void notes.refresh()}>Retry</button> : <button type="button" className="notebook-primary-action" onClick={() => void notes.createNote()}>{icon('add')}Create note</button>}
            </div>}
        </div>

        {notes.listOpen && <div id={dialogId + '-list'} className="notebook-overlay-panel"><NoteList notes={notes.notes} activeNote={notes.activeNote} loading={notes.loading} error={notes.error} onSelect={notes.selectNote} onCreate={notes.createNote} onDelete={notes.deleteNote} onRetry={notes.refresh} /></div>}

        {floating && !minimized && <button type="button" className="notebook-resize-handle" aria-label="Resize notebook. Use arrow keys to resize; hold Shift for smaller steps." title="Resize notebook" onPointerDown={(event) => startPointer(event, 'resize')} onPointerMove={movePointer} onPointerUp={endPointer} onPointerCancel={endPointer} onKeyDown={(event) => keyboardGeometry(event, 'resize')}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 20H20V10Z" /></svg></button>}
      </section>
    </dialog>
  )
}
