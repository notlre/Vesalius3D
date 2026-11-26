import assert from 'node:assert/strict'
import benchmark from './fixtures/rag-benchmark.json' with { type: 'json' }
import { buildChunks } from '../api/_lib/catalog.js'
import { hasComparativeEvidence, planQuestion } from '../api/_lib/questionIntent.js'
import { resolveSubject } from '../api/_lib/subject.js'
import { loadKnowledge, retrieve } from '../api/_lib/retrieve.js'

for (const sample of benchmark.planningCases) {
  const plan = planQuestion(sample.question, sample.context, sample.messages ?? [])
  for (const [key, expected] of Object.entries(sample.expected)) {
    if (key === 'context') assert.deepEqual(plan.context, expected, sample.id)
    else assert.equal(plan[key], expected, sample.id)
  }
}

const chunks = buildChunks()
for (const sample of benchmark.subjectCases) {
  const subject = resolveSubject(sample.question, { system: sample.system }, chunks)
  assert.equal(subject.targets[0]?.structure, sample.structure, sample.id)
}

const localKb = {
  dims: 2,
  chunks: [
    { id: 'dense', kind: 'part', system: 'skeletal', region: 'leg-and-foot', structure: 'Femur', title: 'Femur', text: 'Femur is a bone.' },
    { id: 'lexical', kind: 'part', system: 'skeletal', region: 'arm-and-hand', structure: 'Humerus', title: 'Humerus', text: 'Humerus is a bone in the arm.' },
  ],
  vectors: [[1, 0], [0.53, Math.sqrt(1 - 0.53 ** 2)]],
}
const hybrid = retrieve(localKb, [1, 0], { system: 'skeletal', question: 'humerus', minScore: 0.52 })
assert.equal(hybrid[0].chunk.structure, 'Humerus', 'lexical match should lift a relevant result past a near-tie dense match')
const bm25FloorKb = {
  dims: 2,
  chunks: [
    { id: 'bm25-pass', kind: 'part', system: 'skeletal', region: 'arm-and-hand', structure: 'Humerus', title: 'Humerus', text: 'Humerus is a bone in the arm.' },
    { id: 'bm25-fail', kind: 'part', system: 'skeletal', region: 'leg-and-foot', structure: 'Femur', title: 'Femur', text: 'Femur is a bone in the thigh.' },
  ],
  vectors: [[0.50, Math.sqrt(1 - 0.50 ** 2)], [0.40, Math.sqrt(1 - 0.40 ** 2)]],
}
assert.equal(retrieve(bm25FloorKb, [1, 0], { system: 'skeletal', question: 'humerus' })[0]?.chunk.id, 'bm25-pass')
assert.equal(retrieve(bm25FloorKb, [1, 0], { system: 'skeletal', question: 'femur' }).length, 0)

const kb = await loadKnowledge()
const humerusVector = kb.vectors[kb.chunks.findIndex(({ structure }) => structure === 'Humerus')]
const scoped = retrieve(kb, humerusVector, { system: 'skeletal', question: 'largest bone in the hand', scopeRegion: 'arm-and-hand' })
assert.ok(scoped.length)
assert.ok(scoped.every(({ chunk }) => chunk.kind === 'document' || chunk.region === 'arm-and-hand'))
assert.ok(!scoped.some(({ chunk }) => chunk.structure === 'Femur'))
assert.equal(hasComparativeEvidence(scoped, 'largest', 'bone', 'hand'), false)

console.log(`RAG quality benchmark passed: ${benchmark.planningCases.length} intent cases, ${benchmark.subjectCases.length} name cases, hybrid ranking, and regional retrieval scope.`)
