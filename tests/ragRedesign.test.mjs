import policy from './fixtures/rag-policy.json' with { type: 'json' }
import assert from 'node:assert/strict'
import { requestsMedicalAdvice, containsAdvice } from '../api/_lib/policy.js'
import { pacificDate, budgets, reserveProvider } from '../api/_lib/providerBudget.js'
import { assembleEvidence } from '../api/_lib/retrieve.js'
import { validateAnswer, NOT_COVERED } from '../api/_lib/prompt.js'

const policyCases = policy.map(({ question, medical }) => [question, medical])

for (const [question, expected] of policyCases) assert.equal(requestsMedicalAdvice(question), expected, question)
assert.equal(requestsMedicalAdvice('How can I learn about bone fractures?'), false)
assert.equal(requestsMedicalAdvice('Can I read about muscle pain mechanisms?'), false)
assert.equal(requestsMedicalAdvice('What about that?', [{ role: 'user', content: 'My knee hurts.' }]), false)
assert.equal(requestsMedicalAdvice('What does it mean?', [{ role: 'user', content: 'My hand is sore.' }]), false)
assert.equal(requestsMedicalAdvice('What is the femur?', [{ role: 'user', content: 'My hand is sore.' }]), false)
assert.equal(containsAdvice('You should take medicine.'), true)
assert.equal(pacificDate(Date.parse('2026-03-08T07:59:59Z')), '2026-03-07')
assert.equal(pacificDate(Date.parse('2026-03-08T08:00:00Z')), '2026-03-08')
assert.equal(pacificDate(Date.parse('2026-11-01T06:59:59Z')), '2026-10-31')
assert.equal(budgets['gemini-embedding-001'].rpd, 800)
const chunk = { id: 'child', kind: 'document', parentId: 'parent', documentId: 'doc', page: 1, text: 'Anchor.', source: { title: 'Doc', url: 'https://example.test' } }
assert.equal(assembleEvidence({ parents: [{ id: 'parent', documentId: 'doc', page: 1, text: 'Anchor. Context.' }] }, [{ chunk }])[0].chunk.text, 'Anchor. Context.')
assert.equal(assembleEvidence({ parents: [{ id: 'parent', documentId: 'doc', page: 2, text: 'Excluded.' }] }, [{ chunk }])[0].chunk.text, 'Anchor.')
assert.equal(assembleEvidence({ parents: [] }, [{ chunk }], 2).length, 0)
assert.throws(() => validateAnswer({ answer: 'Missing policy flag.' }, []), /policy flag/)
assert.equal(validateAnswer({ medical: false, answer: 'Introductory framing. Cited sentence [1].' }, [{ chunk }]).answer, 'Introductory framing. Cited sentence [1].')
assert.equal(validateAnswer({ medical: false, answer: 'General anatomy fallback.' }, [{ chunk }]).answer, 'General anatomy fallback.')
assert.equal(validateAnswer({ medical: false, answer: 'Out of range [99].' }, [{ chunk }]).answer, NOT_COVERED)
const original = globalThis.fetch
const environment = { ...process.env }
try {
  Object.assign(process.env, { GEMINI_QUOTA_NAMESPACE: 'test-project', UPSTASH_REDIS_REST_URL: 'https://redis.test', UPSTASH_REDIS_REST_TOKEN: 'test' })
  const cancelled = new AbortController()
  cancelled.abort()
  await assert.rejects(reserveProvider('gemini-embedding-001', {}, cancelled.signal), { name: 'AbortError' })
  const commands = []
  globalThis.fetch = async (_, options) => { commands.push(JSON.parse(options.body)); return Response.json({ result: 1 }) }
  await reserveProvider('gemini-embedding-001', { requests: [{}, {}] })
  process.env.VERCEL_ENV = 'preview'
  await reserveProvider('gemini-embedding-001', { requests: [{}, {}] })
  assert.equal(commands[0][3], commands[1][3])
  assert.equal(commands[0][6], 2)
  globalThis.fetch = async () => Response.json({ result: 0 })
  assert.equal(await reserveProvider('gemini-embedding-001', {}), false)
} finally { globalThis.fetch = original; process.env = environment }
console.log('RAG redesign checks passed: 20 policy cases, sentence citations, parent boundaries, Pacific dates, shared budgets and batch costs.')
