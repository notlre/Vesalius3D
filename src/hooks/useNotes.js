import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { inlineReferenceToken, referencesInNoteBody } from '../utils/noteContent'
import { enrichNoteReferences, validateNotePayload } from '../utils/noteValidation'

const DEBOUNCE_MS = 800
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const lastNoteKey = (userId) => `vesalius-notes:last-note:${userId}`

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

function readLastNoteId(userId) {
  if (!userId) return null
  try {
    const id = localStorage.getItem(lastNoteKey(userId))
    return UUID.test(id ?? '') ? id : null
  } catch { return null }
}

function saveLastNoteId(userId, id) {
  if (!userId) return
  try {
    if (id) localStorage.setItem(lastNoteKey(userId), id)
    else localStorage.removeItem(lastNoteKey(userId))
  } catch { /* Storage can be disabled by the browser. */ }
}

function mapSummary(row) {
  const count = Array.isArray(row.note_references)
    ? Number(row.note_references[0]?.count ?? row.note_references.length ?? 0)
    : Number(row.referenceCount ?? 0)
  return {
    id: row.id,
    title: row.title,
    updatedAt: row.updated_at ?? row.updatedAt,
    referenceCount: count,
  }
}

function mapFullNote(row) {
  if (!row) return null
  return {
    id: row.id,
    title: row.title,
    body: row.body ?? '',
    createdAt: row.created_at ?? row.createdAt,
    updatedAt: row.updated_at ?? row.updatedAt,
    references: enrichNoteReferences(row.note_references ?? row.references ?? []),
  }
}

function friendlyError(error, fallback) {
  if (!error) return fallback
  const msg = typeof error === 'string' ? error : error.message
  return msg || fallback
}

export function useNotes(user) {
  const userId = user?.id ?? null
  const [ownerId, setOwnerId] = useState(userId)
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
  const sessionGenRef = useRef(0)

  if (ownerId !== userId) {
    setOwnerId(userId)
    setNotes([])
    setActiveNote(null)
    setListOpen(false)
    setSaveStatus('saved')
    setError('')
    setLoading(false)
  }

  const setActive = useCallback((note) => {
    activeRef.current = note
    setActiveNote(note)
    saveLastNoteId(userId, note?.id)
  }, [userId])

  // Invalidate pending async note operations and clear mutable refs on sign-out or account switch.
  useLayoutEffect(() => {
    sessionGenRef.current += 1
    clearTimeout(timerRef.current)
    activeRef.current = null
    savedRef.current = null
    savingRef.current = null
    loadedRef.current = false
  }, [userId])

  const fetchSummaries = useCallback(async () => {
    const { data, error: queryError } = await supabase
      .from('notes')
      .select('id, title, updated_at, note_references(count)')
      .order('updated_at', { ascending: false })
    if (queryError) throw new Error(friendlyError(queryError, 'Notebook storage is unavailable.'))
    return (data ?? []).map(mapSummary)
  }, [])

  const fetchNoteById = useCallback(async (id) => {
    const { data, error: queryError } = await supabase
      .from('notes')
      .select('id, title, body, created_at, updated_at, note_references(system, part_id)')
      .eq('id', id)
      .single()
    if (queryError) throw new Error(friendlyError(queryError, 'Note could not be loaded.'))
    return mapFullNote(data)
  }, [])

  const load = useCallback(async () => {
    if (!userId || !supabase) return false
    if (loadedRef.current) return true
    const gen = sessionGenRef.current
    setLoading(true)
    setError('')
    try {
      const summaries = await fetchSummaries()
      if (sessionGenRef.current !== gen) return false
      setNotes(summaries)
      const preferredId = readLastNoteId(userId)
      const selected = summaries.find(({ id }) => id === preferredId) ?? summaries[0] ?? null
      const fullNote = selected ? await fetchNoteById(selected.id) : null
      if (sessionGenRef.current !== gen) return false
      const normalizedNote = normalizeInlineNote(fullNote)
      setActive(normalizedNote)
      savedRef.current = fullNote ? { id: fullNote.id, payload: notePayload(fullNote) } : null
      loadedRef.current = true
      setSaveStatus(normalizedNote && normalizedNote.body !== fullNote.body ? 'unsaved' : 'saved')
      return true
    } catch (cause) {
      if (sessionGenRef.current !== gen) return false
      setError(cause.message)
      return false
    } finally {
      if (sessionGenRef.current === gen) setLoading(false)
    }
  }, [userId, fetchSummaries, fetchNoteById, setActive])

  const flush = useCallback(async () => {
    clearTimeout(timerRef.current)
    if (!userId || !supabase) return true
    const gen = sessionGenRef.current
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
      if (sessionGenRef.current !== gen) return false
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
        const validated = validateNotePayload(payload)
        const { data, error: rpcError } = await supabase.rpc('save_note', {
          p_note_id: id,
          p_title: validated.title,
          p_body: validated.body,
          p_refs: validated.references.map(({ system, partId }) => ({ system, part_id: partId })),
        })
        if (sessionGenRef.current !== gen) return false
        if (rpcError) throw new Error(friendlyError(rpcError, 'Notebook could not be saved. Try again.'))
        if (!data) throw new Error('Note not found.')
        const saved = mapFullNote(data)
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
        if (sessionGenRef.current !== gen) return false
        setError(cause.message)
        setSaveStatus('error')
        return false
      }
    })()
    savingRef.current = operation
    const success = await operation
    if (savingRef.current === operation) savingRef.current = null
    if (sessionGenRef.current !== gen) return false
    if (!success) return false

    const latest = activeRef.current
    if (latest?.id === id && !samePayload(savedRef.current.payload, notePayload(latest))) {
      setSaveStatus('unsaved')
      return flushRef.current()
    }
    setSaveStatus('saved')
    return true
  }, [userId])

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

  useEffect(() => () => clearTimeout(timerRef.current), [])

  const createNote = useCallback(async () => {
    if (!userId || !supabase) return false
    const gen = sessionGenRef.current
    if (!await flush() || sessionGenRef.current !== gen) return false
    setLoading(true)
    setError('')
    try {
      const { data, error: insertError } = await supabase
        .from('notes')
        .insert({ owner_id: userId, title: 'Untitled note', body: '' })
        .select('id, title, body, created_at, updated_at')
        .single()
      if (sessionGenRef.current !== gen) return false
      if (insertError) throw new Error(friendlyError(insertError, 'Could not create note.'))
      const note = mapFullNote({ ...data, note_references: [] })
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
      if (sessionGenRef.current !== gen) return false
      setError(cause.message)
      loadedRef.current = false
      return false
    } finally {
      if (sessionGenRef.current === gen) setLoading(false)
    }
  }, [userId, flush, setActive])

  const selectNote = useCallback(async (id) => {
    if (!userId || !supabase) return false
    if (activeRef.current?.id === id) {
      setListOpen(false)
      return true
    }
    const gen = sessionGenRef.current
    if (!await flush() || sessionGenRef.current !== gen) return false
    setLoading(true)
    setError('')
    try {
      const note = await fetchNoteById(id)
      if (sessionGenRef.current !== gen) return false
      const normalizedNote = normalizeInlineNote(note)
      setActive(normalizedNote)
      savedRef.current = { id: note.id, payload: notePayload(note) }
      setSaveStatus(normalizedNote.body !== note.body ? 'unsaved' : 'saved')
      setListOpen(false)
      return true
    } catch (cause) {
      if (sessionGenRef.current !== gen) return false
      setError(cause.message)
      return false
    } finally {
      if (sessionGenRef.current === gen) setLoading(false)
    }
  }, [userId, flush, fetchNoteById, setActive])

  const deleteNote = useCallback(async (id) => {
    if (!userId || !supabase) return false
    const gen = sessionGenRef.current
    if (!await flush() || sessionGenRef.current !== gen) return false
    setLoading(true)
    setError('')
    try {
      const { error: deleteError } = await supabase.from('notes').delete().eq('id', id)
      if (sessionGenRef.current !== gen) return false
      if (deleteError) throw new Error(friendlyError(deleteError, 'Could not delete note.'))
      const remaining = notes.filter((note) => note.id !== id)
      setNotes(remaining)
      if (activeRef.current?.id === id) {
        setActive(null)
        savedRef.current = null
        const next = remaining[0]
        if (next) {
          const note = await fetchNoteById(next.id)
          if (sessionGenRef.current !== gen) return false
          const normalizedNote = normalizeInlineNote(note)
          setActive(normalizedNote)
          savedRef.current = { id: note.id, payload: notePayload(note) }
          setSaveStatus(normalizedNote.body !== note.body ? 'unsaved' : 'saved')
        }
      }
      if (!activeRef.current) setSaveStatus('saved')
      return true
    } catch (cause) {
      if (sessionGenRef.current !== gen) return false
      setError(cause.message)
      return false
    } finally {
      if (sessionGenRef.current === gen) setLoading(false)
    }
  }, [userId, flush, notes, fetchNoteById, setActive])

  const refresh = useCallback(async () => {
    if (!userId || !supabase) return false
    const gen = sessionGenRef.current
    setLoading(true)
    setError('')
    try {
      const current = activeRef.current
      const summaries = await fetchSummaries()
      if (sessionGenRef.current !== gen) return false
      setNotes(summaries)
      const activeStillExists = current && summaries.some(({ id }) => id === current.id)
      if (!activeStillExists) {
        const preferredId = current?.id ?? readLastNoteId(userId)
        const selected = summaries.find(({ id }) => id === preferredId) ?? summaries[0] ?? null
        const fullNote = selected ? await fetchNoteById(selected.id) : null
        if (sessionGenRef.current !== gen) return false
        const normalizedNote = normalizeInlineNote(fullNote)
        setActive(normalizedNote)
        savedRef.current = fullNote ? { id: fullNote.id, payload: notePayload(fullNote) } : null
        setSaveStatus(normalizedNote && normalizedNote.body !== fullNote.body ? 'unsaved' : 'saved')
      }
      loadedRef.current = true
      return true
    } catch (cause) {
      if (sessionGenRef.current !== gen) return false
      setError(cause.message)
      return false
    } finally {
      if (sessionGenRef.current === gen) setLoading(false)
    }
  }, [userId, fetchSummaries, fetchNoteById, setActive])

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
