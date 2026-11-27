import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { partById } from '../api/_lib/catalog.js'
import { createNotesHandlers } from '../api/_lib/notes.js'
import { inlineReferenceToken } from '../src/utils/noteContent.js'

const secret = 'notes-tests-only-secret-that-is-long-enough'
const noteId = randomUUID()
const records = new Map()
const expose = (note) => ({
  ...note,
  references: note.references.map(({ system, partId }) => {
    const part = partById(system, partId)
    return { system, partId, regionId: part.region, label: part.label }
  }),
})

const repository = {
  async list(ownerId) {
    return [...records.values()].filter((note) => note.ownerId === ownerId).map((note) => ({
      id: note.id, title: note.title, updatedAt: note.updatedAt, referenceCount: note.references.length,
    }))
  },
  async get(ownerId, id) {
    const note = records.get(id)
    if (!note || note.ownerId !== ownerId) return null
    const { ownerId: _ownerId, ...value } = note
    return structuredClone(expose(value))
  },
  async create(ownerId, data) {
    const now = new Date().toISOString()
    const note = { id: noteId, ownerId, ...structuredClone(data), createdAt: now, updatedAt: now }
    records.set(note.id, note)
    const { ownerId: _ownerId, ...value } = note
    return structuredClone(expose(value))
  },
  async update(ownerId, id, data) {
    const note = records.get(id)
    if (!note || note.ownerId !== ownerId) return null
    Object.assign(note, structuredClone(data), { updatedAt: new Date().toISOString() })
    const { ownerId: _ownerId, ...value } = note
    return structuredClone(expose(value))
  },
  async delete(ownerId, id) {
    const note = records.get(id)
    if (!note || note.ownerId !== ownerId) return false
    records.delete(id)
    return true
  },
}

const handlers = createNotesHandlers({ repository, secret })
const origin = 'http://localhost'
const cookieFrom = (response) => response.headers.get('set-cookie')?.split(';')[0]
const cookieHeader = (cookie) => cookie ? { Cookie: cookie } : {}
const collectionRequest = (method = 'GET', options = {}) => new Request(`${origin}/api/notes`, {
  method,
  headers: {
    ...(method !== 'GET' ? { Origin: origin, 'Content-Type': 'application/json' } : {}),
    ...options.headers,
  },
  ...(options.body !== undefined ? { body: options.body } : {}),
})
const itemRequest = (method, id = noteId, options = {}) => new Request(`${origin}/api/note?id=${id}`, {
  method,
  headers: {
    ...(method !== 'GET' ? { Origin: origin, 'Content-Type': 'application/json' } : {}),
    ...options.headers,
  },
  ...(options.body !== undefined ? { body: options.body } : {}),
})

const firstList = await handlers.collection(collectionRequest())
assert.equal(firstList.status, 200)
assert.match(firstList.headers.get('cache-control'), /no-store/)
const ownerCookie = cookieFrom(firstList)
assert.match(ownerCookie, /^vs_notes_owner=[0-9a-f-]+\.[0-9a-f]{64}$/i)
assert.match(firstList.headers.get('set-cookie'), /HttpOnly/)
assert.match(firstList.headers.get('set-cookie'), /SameSite=Lax/)

const created = await handlers.collection(collectionRequest('POST', {
  headers: cookieHeader(ownerCookie),
  body: JSON.stringify({ title: 'Sternum', body: 'Midline bone.', references: [
    { system: 'skeletal', partId: 3 }, { system: 'skeletal', partId: 3 },
  ] }),
}))
assert.equal(created.status, 201)
assert.equal(created.headers.get('location'), `/api/notes/${noteId}`)
const createdNote = await created.json()
assert.equal(createdNote.title, 'Sternum')
assert.equal(createdNote.references.length, 1)
assert.deepEqual(createdNote.references[0], { system: 'skeletal', partId: 3, regionId: 'head-and-neck', label: 'Frontal bone' })

const listed = await handlers.collection(collectionRequest('GET', { headers: cookieHeader(ownerCookie) }))
assert.equal((await listed.json()).notes[0].referenceCount, 1)

const read = await handlers.item(itemRequest('GET', noteId, { headers: cookieHeader(ownerCookie) }))
assert.equal(read.status, 200)
assert.equal((await read.json()).body, 'Midline bone.')

const patched = await handlers.item(itemRequest('PATCH', noteId, {
  headers: cookieHeader(ownerCookie), body: JSON.stringify({ title: 'Updated' }),
}))
assert.equal(patched.status, 200)
assert.equal((await patched.json()).title, 'Updated')

const inlineCreated = await handlers.collection(collectionRequest('POST', {
  headers: cookieHeader(ownerCookie),
  body: JSON.stringify({ title: '   ', body: `Link ${inlineReferenceToken('skeletal', 3)} ${inlineReferenceToken('skeletal', 3)}` }),
}))
assert.equal(inlineCreated.status, 201)
const inlineNote = await inlineCreated.json()
assert.equal(inlineNote.title, 'Untitled note')
assert.equal(inlineNote.references.length, 1)
assert.equal(inlineNote.references[0].partId, 3)

const inlineMismatch = await handlers.collection(collectionRequest('POST', {
  headers: cookieHeader(ownerCookie),
  body: JSON.stringify({ body: `Link ${inlineReferenceToken('skeletal', 3)}`, references: [] }),
}))
assert.equal(inlineMismatch.status, 400)

const otherOwner = await handlers.item(itemRequest('GET'))
assert.equal(otherOwner.status, 404)
assert.ok(cookieFrom(otherOwner))

const tamperedCookie = ownerCookie.replace(/.$/, ownerCookie.endsWith('0') ? '1' : '0')
const tampered = await handlers.item(itemRequest('GET', noteId, { headers: cookieHeader(tamperedCookie) }))
assert.equal(tampered.status, 404)
assert.notEqual(cookieFrom(tampered), tamperedCookie)

for (const [response, status] of [
  [await handlers.collection(collectionRequest('PUT', { headers: cookieHeader(ownerCookie) })), 405],
  [await handlers.item(itemRequest('POST', noteId, { headers: cookieHeader(ownerCookie) })), 405],
  [await handlers.item(itemRequest('GET', 'not-a-uuid', { headers: cookieHeader(ownerCookie) })), 400],
  [await handlers.item(itemRequest('GET', randomUUID(), { headers: cookieHeader(ownerCookie) })), 404],
  [await handlers.collection(collectionRequest('POST', { headers: cookieHeader(ownerCookie), body: '{' })), 400],
  [await handlers.collection(collectionRequest('POST', { headers: cookieHeader(ownerCookie), body: JSON.stringify({ unknown: true }) })), 400],
  [await handlers.collection(collectionRequest('POST', { headers: cookieHeader(ownerCookie), body: JSON.stringify({ references: [{ system: 'fake', partId: 3 }] }) })), 400],
  [await handlers.collection(collectionRequest('POST', { headers: cookieHeader(ownerCookie), body: JSON.stringify({ references: [{ system: 'skeletal', partId: 999999 }] }) })), 400],
  [await handlers.collection(collectionRequest('POST', { headers: cookieHeader(ownerCookie), body: JSON.stringify({ references: Array.from({ length: 21 }, (_, partId) => ({ system: 'skeletal', partId })) }) })), 413],
  [await handlers.collection(collectionRequest('POST', { headers: cookieHeader(ownerCookie), body: JSON.stringify({ title: 'x'.repeat(121) }) })), 413],
  [await handlers.collection(collectionRequest('POST', { headers: cookieHeader(ownerCookie), body: JSON.stringify({ body: 'x'.repeat(20_001) }) })), 413],
  [await handlers.collection(collectionRequest('POST', { headers: cookieHeader(ownerCookie), body: JSON.stringify({ body: 'x'.repeat(100_001) }) })), 413],
  [await handlers.item(itemRequest('PATCH', noteId, { headers: cookieHeader(ownerCookie), body: '{}' })), 400],
  [await handlers.collection(collectionRequest('POST', { headers: { ...cookieHeader(ownerCookie), Origin: 'https://other.test' }, body: '{}' })), 403],
  [await handlers.collection(new Request(`${origin}/api/notes`, { method: 'POST', headers: { ...cookieHeader(ownerCookie), 'Content-Type': 'application/json' }, body: '{}' })), 403],
]) {
  assert.equal(response.status, status)
  assert.match(response.headers.get('cache-control'), /no-store/)
}

const unsupported = await handlers.collection(collectionRequest('DELETE', { headers: cookieHeader(ownerCookie) }))
assert.equal(unsupported.headers.get('allow'), 'GET, POST')
const unsupportedItem = await handlers.item(itemRequest('PUT', noteId, { headers: cookieHeader(ownerCookie) }))
assert.equal(unsupportedItem.headers.get('allow'), 'GET, PATCH, DELETE')

const deleted = await handlers.item(itemRequest('DELETE', noteId, { headers: cookieHeader(ownerCookie) }))
assert.equal(deleted.status, 204)
assert.equal(await deleted.text(), '')
assert.equal((await handlers.item(itemRequest('GET', noteId, { headers: cookieHeader(ownerCookie) }))).status, 404)

const broken = createNotesHandlers({ secret, repository: { list: async () => { throw new Error('private database detail') } } })
const storageError = await broken.collection(collectionRequest())
assert.equal(storageError.status, 503)
assert.equal((await storageError.json()).error, 'Notebook storage is temporarily unavailable.')

const missingSecret = createNotesHandlers({ repository })
assert.equal((await missingSecret.collection(collectionRequest())).status, 503)

console.log('Notebook REST checks passed: ownership, statuses, validation, and error handling.')
