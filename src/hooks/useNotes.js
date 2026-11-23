import { useCallback, useEffect, useRef, useState } from 'react'
import { inlineReferenceToken, referencesInNoteBody } from '../utils/noteContent'

const DEBOUNCE_MS = 800
const LAST_NOTE_KEY = 'vesalius-notes:last-note'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

async function request(path, options = {}) {
  const startedAt = performance.now()
  const method = options.method ?? 'GET'
  const response = await fetch(path, {
    ...options,
    headers: options.body ? { 'Content-Type': 'application/json', ...options.headers } : options.headers,
    credentials: 'same-origin',
  })
  if (response.status === 204) return null
  const value = await response.json().catch(() => null)
  if (response.ok && value == null) throw new Error('Notes service is unavailable.')
  if (import.meta.env.DEV) {
    const operation = path.includes('include=active') ? 'bootstrap' : method.toLowerCase()
    console.debug(`[notes:${operation}] ${response.status} · ${(performance.now() - startedAt).toFixed(0)} ms client · ${response.headers.get('server-timing') ?? 'no server timing'}`)
  }
  if (!response.ok) throw new Error(value?.error || 'Notebook could not be saved. Try again.')
  return value
}

const notePayload = (note) => ({
  title: note.title,
  body: note.body,
  references: note.references.map(({ system, partId }) => ({ system, partId }))
    .sort((a, b) => a.system.localeCompare(b.system) || a.partId - b.partId),
})

const samePayload = (left, right) => JSON.stringify(left) === JSON.stringify(right)

function normalizeInlineNote(note) {
  if (!note) return null
  const existing = new Set(referencesInNoteBody(note.body).map(({ system, partId }) => `${system}:${partId}`))
  const missing = note.references.filter(({ system, partId }) => !existing.has(`${system}:${partId}`))
  if (!missing.length) return note
  const separator = note.body ? (note.body.endsWith('\n') ? '' : '\n') : ''
  const body = `${note.body}${separator}${missing.map(({ system, partId }) => inlineReferenceToken(system, partId)).join('\n')}`
  return { ...note, body }
}

function readLastNoteId() {
  try {
    const id = localStorage.getItem(LAST_NOTE_KEY)
    return UUID.test(id ?? '') ? id : null
  } catch { return null }
}

function bootstrapUrl(activeId = readLastNoteId()) {
  const query = new URLSearchParams({ include: 'active' })
  if (activeId) query.set('activeId', activeId)
  return `/api/notes?${query}`
}

function saveLastNoteId(id) {
  try {
    if (id) localStorage.setItem(LAST_NOTE_KEY, id)
    else localStorage.removeItem(LAST_NOTE_KEY)
  } catch { /* Storage can be disabled by the browser. */ }
}

export function useNotes() {
  const [notes, setNotes] = useState([])
  const [activeNote, setActiveNote] = useState(null)
  const [loading, setLoading] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const [saveStatus, setSaveStatus] = useState('saved')
  const [error, setError] = useState('')
  const activeRef = useRef(null)
  const loadedRef = useRef(false)
  const savingRef = useRef(null)
  const savedRef = useRef(null)
  const flushRef = useRef(async () => true)
  const timerRef = useRef(null)
  const loadControllerRef = useRef(null)

  const setActive = useCallback((note) => {
    activeRef.current = note
    setActiveNote(note)
    saveLastNoteId(note?.id)
  }, [])

  const load = useCallback(async () => {
    if (loadedRef.current) return true
    loadControllerRef.current?.abort()
    const controller = new AbortController()
    loadControllerRef.current = controller
    setLoading(true)
    setError('')
    try {
      const { notes: summaries, activeNote } = await request(bootstrapUrl(), { signal: controller.signal })
      if (controller.signal.aborted) return false
      setNotes(summaries)
      const normalizedNote = normalizeInlineNote(activeNote)
      setActive(normalizedNote)
      savedRef.current = activeNote ? { id: activeNote.id, payload: notePayload(activeNote) } : null
      loadedRef.current = true
      setSaveStatus(normalizedNote && normalizedNote.body !== activeNote.body ? 'unsaved' : 'saved')
      return true
    } catch (cause) {
      if (cause.name !== 'AbortError') setError(cause.message)
      return false
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [setActive])

  const flush = useCallback(async () => {
    clearTimeout(timerRef.current)
    const note = activeRef.current
    if (!note) return true
    const id = note.id
    const payload = notePayload(note)
    if (savedRef.current?.id === id && samePayload(savedRef.current.payload, payload)) {
      setSaveStatus('saved')
      return true
    }

    if (savingRef.current) {
      const success = await savingRef.current
      if (!success) return false
      if (activeRef.current?.id !== id) return false
      const latest = activeRef.current
      if (savedRef.current?.id === id && samePayload(savedRef.current.payload, notePayload(latest))) {
        setSaveStatus('saved')
        return true
      }
      return flushRef.current()
    }

    setSaveStatus('saving')
    setError('')
    const operation = (async () => {
      try {
        const saved = await request(`/api/notes/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
        savedRef.current = { id, payload: notePayload(saved) }
        setNotes((current) => current.map((item) => item.id === id
          ? { ...item, title: saved.title, updatedAt: saved.updatedAt, referenceCount: saved.references.length }
          : item).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)))
        if (activeRef.current?.id === id) {
          const latest = activeRef.current
          const merged = samePayload(notePayload(latest), payload) ? saved : {
            ...latest,
            createdAt: saved.createdAt,
            updatedAt: saved.updatedAt,
          }
          activeRef.current = merged
          setActiveNote(merged)
        }
        return true
      } catch (cause) {
        setError(cause.message)
        setSaveStatus('error')
        return false
      }
    })()
    savingRef.current = operation
    const success = await operation
    if (savingRef.current === operation) savingRef.current = null
    if (!success) return false

    const latest = activeRef.current
    if (latest?.id === id && !samePayload(savedRef.current.payload, notePayload(latest))) {
      setSaveStatus('unsaved')
      return flushRef.current()
    }
    setSaveStatus('saved')
    return true
  }, [])

  useEffect(() => { flushRef.current = flush }, [flush])

  const edit = useCallback((changes) => {
    const current = activeRef.current
    if (!current) return
    const next = { ...current, ...changes }
    activeRef.current = next
    setActiveNote(next)
    setSaveStatus('unsaved')
    setError('')
  }, [])

  useEffect(() => {
    if (saveStatus !== 'unsaved' || !activeNote) return undefined
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => { void flush() }, DEBOUNCE_MS)
    return () => clearTimeout(timerRef.current)
  }, [activeNote, saveStatus, flush])

  useEffect(() => {
    if (!['unsaved', 'saving', 'error'].includes(saveStatus)) return undefined
    const beforeUnload = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [saveStatus])

  useEffect(() => () => {
    clearTimeout(timerRef.current)
    loadControllerRef.current?.abort()
  }, [])

  const createNote = useCallback(async () => {
    if (!await flush()) return false
    setLoading(true)
    setError('')
    try {
      const note = await request('/api/notes', { method: 'POST', body: JSON.stringify({}) })
      setNotes((current) => [
        { id: note.id, title: note.title, updatedAt: note.updatedAt, referenceCount: 0 },
        ...current.filter(({ id }) => id !== note.id),
      ])
      setActive(note)
      savedRef.current = { id: note.id, payload: notePayload(note) }
      setListOpen(false)
      setSaveStatus('saved')
      loadedRef.current = true
      return true
    } catch (cause) {
      setError(cause.message)
      loadedRef.current = false
      return false
    } finally {
      setLoading(false)
    }
  }, [flush, setActive])

  const selectNote = useCallback(async (id) => {
    if (activeRef.current?.id === id) {
      setListOpen(false)
      return true
    }
    if (!await flush()) return false
    setLoading(true)
    setError('')
    try {
      const note = await request(`/api/notes/${id}`)
      const normalizedNote = normalizeInlineNote(note)
      setActive(normalizedNote)
      savedRef.current = { id: note.id, payload: notePayload(note) }
      setSaveStatus(normalizedNote.body !== note.body ? 'unsaved' : 'saved')
      setListOpen(false)
      return true
    } catch (cause) {
      setError(cause.message)
      return false
    } finally {
      setLoading(false)
    }
  }, [flush, setActive])

  const deleteNote = useCallback(async (id) => {
    if (!await flush()) return false
    setLoading(true)
    setError('')
    try {
      await request(`/api/notes/${id}`, { method: 'DELETE' })
      const remaining = notes.filter((note) => note.id !== id)
      setNotes(remaining)
      if (activeRef.current?.id === id) {
        setActive(null)
        savedRef.current = null
        const next = remaining[0]
        if (next) {
          const note = await request(`/api/notes/${next.id}`)
          const normalizedNote = normalizeInlineNote(note)
          setActive(normalizedNote)
          savedRef.current = { id: note.id, payload: notePayload(note) }
          setSaveStatus(normalizedNote.body !== note.body ? 'unsaved' : 'saved')
        }
      }
      if (!activeRef.current) setSaveStatus('saved')
      return true
    } catch (cause) {
      setError(cause.message)
      return false
    } finally {
      setLoading(false)
    }
  }, [flush, notes, setActive])

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const current = activeRef.current
      const { notes: summaries, activeNote } = await request(bootstrapUrl(current?.id ?? readLastNoteId()))
      setNotes(summaries)
      const activeStillExists = current && summaries.some(({ id }) => id === current.id)
      if (!activeStillExists) {
        const normalizedNote = normalizeInlineNote(activeNote)
        setActive(normalizedNote)
        savedRef.current = activeNote ? { id: activeNote.id, payload: notePayload(activeNote) } : null
        setSaveStatus(normalizedNote && normalizedNote.body !== activeNote.body ? 'unsaved' : 'saved')
      }
      loadedRef.current = true
      return true
    } catch (cause) {
      setError(cause.message)
      return false
    } finally {
      setLoading(false)
    }
  }, [setActive])

  const retry = useCallback(() => {
    setSaveStatus('unsaved')
    setError('')
    return flush()
  }, [flush])

  return {
    notes, activeNote, loading, listOpen, saveStatus, error,
    load, refresh, edit, flush, createNote, selectNote, deleteNote, retry,
    setListOpen,
  }
}
