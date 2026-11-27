import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import { neon } from '@neondatabase/serverless'
import { partById } from '../../src/utils/parts.js'
import { parseNoteBody } from '../../src/utils/noteContent.js'

const COOKIE_NAME = 'vs_notes_owner'
const COOKIE_AGE = 60 * 60 * 24 * 365
const MAX_BODY_BYTES = 100_000
const MAX_TITLE = 120
const MAX_NOTE_BODY = 20_000
const MAX_REFERENCES = 20
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

class NotesError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

const json = (value, status = 200, headers = {}) => Response.json(value, {
  status,
  headers: { 'Cache-Control': 'no-store', ...headers },
})

const cookieValue = (request) => {
  const cookie = request.headers.get('cookie') ?? ''
  for (const entry of cookie.split(';')) {
    const [name, ...value] = entry.trim().split('=')
    if (name === COOKIE_NAME) return value.join('=')
  }
  return null
}

const sign = (id, secret) => createHmac('sha256', secret).update(id).digest('hex')

function ownerFor(request, secret) {
  const current = cookieValue(request)
  if (current) {
    const [id, signature] = current.split('.')
    if (UUID.test(id ?? '') && /^[0-9a-f]{64}$/i.test(signature ?? '')) {
      const expected = Buffer.from(sign(id, secret), 'hex')
      const received = Buffer.from(signature, 'hex')
      if (expected.length === received.length && timingSafeEqual(expected, received)) {
        return { id, setCookie: null }
      }
    }
  }

  const id = randomUUID()
  const secure = new URL(request.url).protocol === 'https:' || process.env.NODE_ENV === 'production'
  const setCookie = `${COOKIE_NAME}=${id}.${sign(id, secret)}; Max-Age=${COOKIE_AGE}; Path=/; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`
  return { id, setCookie }
}

function validateOrigin(request) {
  return request.headers.get('origin') === new URL(request.url).origin
}

async function readPayload(request) {
  const length = Number(request.headers.get('content-length'))
  if (Number.isFinite(length) && length > MAX_BODY_BYTES) throw new NotesError('Request body is too large.', 413)
  if (!request.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    throw new NotesError('Send a JSON request body.', 400)
  }
  const raw = await request.text()
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) throw new NotesError('Request body is too large.', 413)
  try {
    const payload = JSON.parse(raw)
    if (!payload || Array.isArray(payload) || typeof payload !== 'object') throw new Error('Not an object')
    return payload
  } catch {
    throw new NotesError('Request body must be valid JSON.', 400)
  }
}

function validatePayload(payload, partial = false) {
  const allowed = new Set(['title', 'body', 'references'])
  if (Object.keys(payload).some((key) => !allowed.has(key))) throw new NotesError('Request contains an unknown field.', 400)
  if (partial && Object.keys(payload).length === 0) throw new NotesError('Provide at least one field to update.', 400)

  let title
  if ('title' in payload) {
    if (typeof payload.title !== 'string') throw new NotesError('Title must be text.', 400)
    if (payload.title.length > MAX_TITLE) throw new NotesError(`Title must be ${MAX_TITLE} characters or fewer.`, 413)
    title = payload.title.trim() || 'Untitled note'
  } else if (!partial) title = 'Untitled note'

  let body
  let inlineReferences = []
  if ('body' in payload) {
    if (typeof payload.body !== 'string') throw new NotesError('Note body must be text.', 400)
    body = payload.body
    let segments
    try { segments = parseNoteBody(body) } catch { throw new NotesError('Note contains an invalid anatomy reference.', 400) }
    let visibleLength = 0
    const unique = new Map()
    for (const segment of segments) {
      if (segment.type === 'text') {
        visibleLength += segment.text.length
        continue
      }
      const part = partById(segment.system, segment.partId)
      if (!part) throw new NotesError('A referenced anatomy part does not exist.', 400)
      visibleLength += part.label.length
      unique.set(`${segment.system}:${segment.partId}`, { system: segment.system, partId: segment.partId })
    }
    if (visibleLength > MAX_NOTE_BODY) throw new NotesError(`Note body must be ${MAX_NOTE_BODY} characters or fewer.`, 413)
    if (unique.size > MAX_REFERENCES) throw new NotesError(`A note can reference at most ${MAX_REFERENCES} unique parts.`, 413)
    inlineReferences = [...unique.values()]
  } else if (!partial) body = ''

  let references
  if ('references' in payload) {
    if (!Array.isArray(payload.references)) throw new NotesError('References must be an array.', 400)
    if (payload.references.length > MAX_REFERENCES) throw new NotesError(`A note can have at most ${MAX_REFERENCES} references.`, 413)
    const unique = new Map()
    for (const reference of payload.references) {
      if (!reference || Array.isArray(reference) || typeof reference !== 'object'
        || Object.keys(reference).some((key) => !['system', 'partId'].includes(key))) {
        throw new NotesError('Each reference must contain only system and partId.', 400)
      }
      const { system, partId } = reference
      if (!['skeletal', 'muscular'].includes(system) || !Number.isInteger(partId)) {
        throw new NotesError('Reference system or partId is invalid.', 400)
      }
      const part = partById(system, partId)
      if (!part) throw new NotesError('A referenced anatomy part does not exist.', 400)
      unique.set(`${system}:${partId}`, { system, partId })
    }
    references = [...unique.values()]
  }

  if (inlineReferences.length && references !== undefined) {
    const submitted = new Set(references.map(({ system, partId }) => `${system}:${partId}`))
    if (submitted.size !== inlineReferences.length || inlineReferences.some(({ system, partId }) => !submitted.has(`${system}:${partId}`))) {
      throw new NotesError('References must match the anatomy links in the note.', 400)
    }
  }
  if (body !== undefined && (inlineReferences.length || references === undefined)) references = inlineReferences
  else if (!partial && references === undefined) references = []

  return { ...(title !== undefined && { title }), ...(body !== undefined && { body }), ...(references !== undefined && { references }) }
}

function enrichReferences(references = []) {
  return references.map(({ system, partId }) => {
    const part = partById(system, Number(partId))
    return part ? { system, partId: Number(partId), regionId: part.region, label: partById(system, Number(partId)).label } : null
  }).filter(Boolean)
}

function createRepository() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new NotesError('Notebook storage is not configured.', 503)
  const sql = neon(connectionString)
  const fetchOne = async (ownerId, noteId) => {
    const [row] = await sql`
      SELECT n.id::text AS id, n.title, n.body,
        n.created_at AS "createdAt", n.updated_at AS "updatedAt",
        COALESCE(json_agg(json_build_object('system', r.system, 'partId', r.part_id))
          FILTER (WHERE r.note_id IS NOT NULL), '[]'::json) AS references
      FROM notes n
      LEFT JOIN note_references r ON r.note_id = n.id
      WHERE n.id = ${noteId}::uuid AND n.owner_id = ${ownerId}::uuid
      GROUP BY n.id
    `
    return row ? { ...row, references: enrichReferences(row.references) } : null
  }

  return {
    async bootstrap(ownerId, activeId) {
      const [row] = await sql`
        WITH summaries AS (
          SELECT n.id::text AS id, n.title, n.updated_at AS "updatedAt",
            count(r.part_id)::int AS "referenceCount"
          FROM notes n
          LEFT JOIN note_references r ON r.note_id = n.id
          WHERE n.owner_id = ${ownerId}::uuid
          GROUP BY n.id
        ), selected_note AS (
          SELECT n.id::text AS id, n.title, n.body,
            n.created_at AS "createdAt", n.updated_at AS "updatedAt",
            COALESCE(json_agg(json_build_object('system', r.system, 'partId', r.part_id))
              FILTER (WHERE r.note_id IS NOT NULL), '[]'::json) AS refs
          FROM notes n
          LEFT JOIN note_references r ON r.note_id = n.id
          WHERE n.id = COALESCE(
            (SELECT preferred.id FROM notes preferred
              WHERE preferred.owner_id = ${ownerId}::uuid AND preferred.id = ${activeId}::uuid),
            (SELECT newest.id FROM notes newest
              WHERE newest.owner_id = ${ownerId}::uuid
              ORDER BY newest.updated_at DESC LIMIT 1)
          )
          AND n.owner_id = ${ownerId}::uuid
          GROUP BY n.id
        )
        SELECT
          COALESCE((SELECT json_agg(to_jsonb(summary) ORDER BY summary."updatedAt" DESC)
            FROM summaries summary), '[]'::json) AS notes,
          (SELECT json_build_object(
            'id', id, 'title', title, 'body', body,
            'createdAt', "createdAt", 'updatedAt', "updatedAt", 'references', refs
          ) FROM selected_note) AS "activeNote"
      `
      const activeNote = row.activeNote
      return {
        notes: row.notes,
        activeNote: activeNote ? { ...activeNote, references: enrichReferences(activeNote.references) } : null,
      }
    },
    async list(ownerId) {
      return sql`
        SELECT n.id::text AS id, n.title, n.updated_at AS "updatedAt",
          count(r.part_id)::int AS "referenceCount"
        FROM notes n
        LEFT JOIN note_references r ON r.note_id = n.id
        WHERE n.owner_id = ${ownerId}::uuid
        GROUP BY n.id
        ORDER BY n.updated_at DESC
      `
    },
    async get(ownerId, noteId) {
      return fetchOne(ownerId, noteId)
    },
    async create(ownerId, data) {
      const id = randomUUID()
      await sql.transaction([
        sql`INSERT INTO notes (id, owner_id, title, body) VALUES (${id}::uuid, ${ownerId}::uuid, ${data.title}, ${data.body})`,
        sql`
          INSERT INTO note_references (note_id, system, part_id)
          SELECT ${id}::uuid, reference.system, reference.part_id
          FROM jsonb_to_recordset(${JSON.stringify(data.references.map(({ system, partId }) => ({ system, part_id: partId })))}::jsonb) AS reference(system text, part_id integer)
        `,
      ])
      return fetchOne(ownerId, id)
    },
    async update(ownerId, noteId, data) {
      const fields = []
      if (data.title !== undefined) fields.push(['title', data.title])
      if (data.body !== undefined) fields.push(['body', data.body])

      if (data.references !== undefined) {
        const assignments = []
        const values = []
        for (const [key, value] of fields) {
          assignments.push(`${key} = $${values.length + 3}`)
          values.push(value)
        }
        assignments.push('updated_at = now()')
        const updateQuery = sql.query(
          `UPDATE notes SET ${assignments.join(', ')} WHERE id = $1::uuid AND owner_id = $2::uuid`,
          [noteId, ownerId, ...values],
        )
        const deleteQuery = sql`
          DELETE FROM note_references r USING notes n
          WHERE r.note_id = n.id AND n.id = ${noteId}::uuid AND n.owner_id = ${ownerId}::uuid
        `
        const insertQuery = sql`
          INSERT INTO note_references (note_id, system, part_id)
          SELECT n.id, reference.system, reference.part_id
          FROM notes n
          CROSS JOIN jsonb_to_recordset(${JSON.stringify(data.references.map(({ system, partId }) => ({ system, part_id: partId })))}::jsonb) AS reference(system text, part_id integer)
          WHERE n.id = ${noteId}::uuid AND n.owner_id = ${ownerId}::uuid
        `
        await sql.transaction([updateQuery, deleteQuery, insertQuery])
      } else if (fields.length) {
        const assignments = fields.map(([key], index) => `${key} = $${index + 3}`)
        assignments.push('updated_at = now()')
        await sql.query(
          `UPDATE notes SET ${assignments.join(', ')} WHERE id = $1::uuid AND owner_id = $2::uuid`,
          [noteId, ownerId, ...fields.map(([, value]) => value)],
        )
      }
      return fetchOne(ownerId, noteId)
    },
    async delete(ownerId, noteId) {
      const rows = await sql`
        DELETE FROM notes WHERE id = ${noteId}::uuid AND owner_id = ${ownerId}::uuid RETURNING id
      `
      return rows.length > 0
    },
  }
}

export function createNotesHandlers({ repository, secret = process.env.NOTES_COOKIE_SECRET } = {}) {
  const getRepository = () => repository ?? createRepository()

  async function respond(request, run) {
    const startedAt = performance.now()
    let databaseMs = 0
    const measureDatabase = async (operation) => {
      const queryStartedAt = performance.now()
      try { return await operation() } finally { databaseMs += performance.now() - queryStartedAt }
    }
    const withTiming = (response) => {
      const timings = [`api;dur=${(performance.now() - startedAt).toFixed(1)}`]
      if (databaseMs) timings.push(`db;dur=${databaseMs.toFixed(1)}`)
      response.headers.set('Server-Timing', timings.join(', '))
      return response
    }
    const headers = { 'Cache-Control': 'no-store' }
    let setCookie = null
    try {
      if (!secret || secret.length < 32) throw new NotesError('Notebook storage is not configured.', 503)
      if (['POST', 'PATCH', 'DELETE'].includes(request.method) && !validateOrigin(request)) {
        throw new NotesError('Request origin is not allowed.', 403)
      }
      const owner = ownerFor(request, secret)
      setCookie = owner.setCookie
      const result = await run(owner.id, getRepository, measureDatabase)
      if (setCookie) headers['Set-Cookie'] = setCookie
      if (result instanceof Response) {
        for (const [name, value] of Object.entries(headers)) result.headers.set(name, value)
        return withTiming(result)
      }
      const { status = 200, value, responseHeaders = {} } = result
      if (status === 204) return withTiming(new Response(null, { status, headers: { ...headers, ...responseHeaders } }))
      return withTiming(json(value, status, { ...headers, ...responseHeaders }))
    } catch (error) {
      const status = error instanceof NotesError ? error.status : 503
      const message = error instanceof NotesError ? error.message : 'Notebook storage is temporarily unavailable.'
      if (!(error instanceof NotesError)) console.error('notes: storage request failed')
      return withTiming(json({ error: message }, status, setCookie ? { 'Set-Cookie': setCookie } : {}))
    }
  }

  return {
    collection(request) {
      return respond(request, async (ownerId, getStore, measureDatabase) => {
        if (request.method === 'GET') {
          const store = getStore()
          if (new URL(request.url).searchParams.get('include') === 'active') {
            const activeId = new URL(request.url).searchParams.get('activeId') || null
            if (activeId && !UUID.test(activeId)) throw new NotesError('Note ID is invalid.', 400)
            if (store.bootstrap) {
              return { value: await measureDatabase(() => store.bootstrap(ownerId, activeId)) }
            }
            const summaries = await measureDatabase(() => store.list(ownerId))
            const selected = summaries.find(({ id }) => id === activeId) ?? summaries[0]
            const activeNote = selected ? await measureDatabase(() => store.get(ownerId, selected.id)) : null
            return { value: { notes: summaries, activeNote } }
          }
          return { value: { notes: await store.list(ownerId) } }
        }
        if (request.method === 'POST') {
          const data = validatePayload(await readPayload(request))
          const store = getStore()
          const note = await store.create(ownerId, data)
          return { status: 201, value: note, responseHeaders: { Location: `/api/notes/${note.id}` } }
        }
        throw new NotesError('Use GET or POST.', 405)
      }).then((response) => {
        if (response.status === 405) response.headers.set('Allow', 'GET, POST')
        return response
      })
    },
    item(request) {
      return respond(request, async (ownerId, getStore) => {
        if (!['GET', 'PATCH', 'DELETE'].includes(request.method)) throw new NotesError('Use GET, PATCH, or DELETE.', 405)
        const noteId = new URL(request.url).searchParams.get('id')
        if (!UUID.test(noteId ?? '')) throw new NotesError('Note ID is invalid.', 400)
        const store = getStore()
        if (request.method === 'GET') {
          const note = await store.get(ownerId, noteId)
          if (!note) throw new NotesError('Note not found.', 404)
          return { value: note }
        }
        if (request.method === 'PATCH') {
          const data = validatePayload(await readPayload(request), true)
          const note = await store.update(ownerId, noteId, data)
          if (!note) throw new NotesError('Note not found.', 404)
          return { value: note }
        }
        if (request.method === 'DELETE') {
          if (!await store.delete(ownerId, noteId)) throw new NotesError('Note not found.', 404)
          return { status: 204, value: null }
        }
      }).then((response) => {
        if (response.status === 405) response.headers.set('Allow', 'GET, PATCH, DELETE')
        return response
      })
    },
  }
}
