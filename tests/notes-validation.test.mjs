import assert from 'node:assert/strict'
import { requireUser } from '../api/_lib/auth.js'
import { inlineReferenceToken } from '../src/utils/noteContent.js'
import { enrichNoteReferences, validateNotePayload } from '../src/utils/noteValidation.js'
import { emptyProgress, getRegionBest, mergeLearnBest, progressFromRows } from '../src/utils/learnProgress.js'

// 1. Note validation & enrichment
const basic = validateNotePayload({
  title: '  Sternum  ',
  body: 'Midline bone.',
  references: [{ system: 'skeletal', partId: 3 }, { system: 'skeletal', partId: 3 }],
})
assert.equal(basic.title, 'Sternum')
assert.equal(basic.references.length, 1)
assert.deepEqual(enrichNoteReferences(basic.references)[0], {
  system: 'skeletal', partId: 3, regionId: 'head-and-neck', label: 'Frontal bone',
})

const inline = validateNotePayload({
  title: '   ',
  body: `Link ${inlineReferenceToken('skeletal', 3)} ${inlineReferenceToken('skeletal', 3)}`,
})
assert.equal(inline.title, 'Untitled note')
assert.equal(inline.references.length, 1)

assert.throws(() => validateNotePayload({ body: `Link ${inlineReferenceToken('skeletal', 3)}`, references: [] }))
assert.throws(() => validateNotePayload({ title: 'x'.repeat(121) }))
assert.throws(() => validateNotePayload({ body: 'x'.repeat(20_001) }))
assert.throws(() => validateNotePayload({ references: [{ system: 'fake', partId: 3 }] }))
assert.throws(() => validateNotePayload({ references: [{ system: 'skeletal', partId: 999999 }] }))
assert.throws(() => validateNotePayload({
  references: Array.from({ length: 21 }, (_, partId) => ({ system: 'skeletal', partId })),
}))

// 2. Learn progress helpers
const fromRows = progressFromRows([
  { system: 'skeletal', region: 'head-and-neck', mode: 'nameIt', correct: 4, total: 10 },
  { system: 'skeletal', region: 'head-and-neck', mode: 'findIt', correct: 7, total: 10 },
  { system: 'invalid', region: 'head-and-neck', mode: 'findIt', correct: 10, total: 10 },
])
assert.equal(getRegionBest(fromRows, 'skeletal', 'head-and-neck', 10).percentage, 70)
const notBetter = mergeLearnBest(fromRows, 'skeletal', 'head-and-neck', 'findIt', { correct: 5, total: 10 })
assert.equal(notBetter.improved, false)
const better = mergeLearnBest(emptyProgress(), 'skeletal', 'head-and-neck', 'nameIt', { correct: 9, total: 10 })
assert.equal(better.improved, true)
assert.equal(getRegionBest(better.progress, 'skeletal', 'head-and-neck', 10).percentage, 90)

// 3. Server-side Supabase JWT verification
const originalFetch = globalThis.fetch
const savedEnv = { ...process.env }
process.env.SUPABASE_URL = 'https://auth.test'
process.env.SUPABASE_ANON_KEY = 'anon-test-key'

try {
  await assert.rejects(
    () => requireUser(new Request('http://localhost/api/chat', { method: 'POST' })),
    (error) => error.status === 401,
  )

  globalThis.fetch = async () => new Response('', { status: 401 })
  await assert.rejects(
    () => requireUser(new Request('http://localhost/api/chat', {
      method: 'POST', headers: { Authorization: 'Bearer bad-token' },
    })),
    (error) => error.status === 401,
  )

  globalThis.fetch = async () => new Response('', { status: 500 })
  await assert.rejects(
    () => requireUser(new Request('http://localhost/api/chat', {
      method: 'POST', headers: { Authorization: 'Bearer any-token' },
    })),
    (error) => error.status === 503,
  )

  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), 'https://auth.test/auth/v1/user')
    assert.equal(options.headers.apikey, 'anon-test-key')
    assert.equal(options.headers.Authorization, 'Bearer good-token')
    return Response.json({ id: 'user-123', email: 'student@vesalius.test' })
  }
  const user = await requireUser(new Request('http://localhost/api/chat', {
    method: 'POST', headers: { Authorization: 'Bearer good-token' },
  }))
  assert.deepEqual(user, { id: 'user-123', email: 'student@vesalius.test' })
} finally {
  globalThis.fetch = originalFetch
  for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key]
  Object.assign(process.env, savedEnv)
}

console.log('Notes validation, Learn progress, and auth checks passed.')
