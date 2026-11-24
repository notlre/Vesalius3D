import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildKnowledge } from '../scripts/build-kb.mjs'
import { createKnowledgeLoader, validateKnowledge } from '../api/_lib/knowledge.js'
import { fingerprint } from '../api/_lib/catalog.js'
import { EMBEDDING_MODEL, EMBEDDING_DIMS } from '../api/_lib/gemini.js'

const directory = await mkdtemp(join(tmpdir(), 'vesalius-kb-test-'))
const path = join(directory, 'kb.json')
const vector = Array.from({ length: EMBEDDING_DIMS }, (_, i) => Number(i === 0))
const old = [{ id: 'old', text: 'Old complete evidence' }]
const original = JSON.stringify({ model: EMBEDDING_MODEL, dims: EMBEDDING_DIMS, chunks: old, hash: fingerprint(old), vectors: [vector] })
const chunks = Array.from({ length: 81 }, (_, i) => ({ id: `new:${i}`, text: `New evidence ${i}` }))
try {
  await writeFile(path, original)
  let calls = 0
  await assert.rejects(buildKnowledge({ chunks, path, pause: async () => {}, embed: async (texts) => {
    if (++calls === 2) throw new Error('Simulated provider interruption')
    return texts.map(() => ({ values: vector }))
  } }), /Simulated provider interruption/)
  assert.equal(await readFile(path, 'utf8'), original)
  assert.equal(validateKnowledge(JSON.parse(original), old).vectors.length, 1)
  const checkpoint = JSON.parse(await readFile(path + '.checkpoint', 'utf8'))
  assert.equal(checkpoint.vectors.filter(Boolean).length, 4)
  let embedded = 0
  await buildKnowledge({ chunks, path, pause: async () => {}, embed: async (texts) => {
    embedded += texts.length
    return texts.map(() => ({ values: vector }))
  } })
  assert.equal(embedded, 77)
  assert.equal(validateKnowledge(JSON.parse(await readFile(path, 'utf8')), chunks).vectors.length, 81)
  const contextualPath = join(directory, 'contextual.json')
  let contextualCalls = 0
  const contextualEmbed = async (texts) => { contextualCalls += texts.length; return texts.map(() => ({ values: vector })) }
  const document = { id: 'contextual', kind: 'document', text: 'Evidence.', embeddingText: 'Section A | Evidence.' }
  await buildKnowledge({ chunks: [document], path: contextualPath, embed: contextualEmbed, pause: async () => {} })
  await buildKnowledge({ chunks: [{ ...document, embeddingText: 'Section B | Evidence.' }], path: contextualPath, embed: contextualEmbed, pause: async () => {} })
  assert.equal(contextualCalls, 2, 'Changed embedding context must invalidate the vector')
  await buildKnowledge({ chunks: [{ ...document, title: 'Metadata change', embeddingText: 'Section B | Evidence.' }], path: contextualPath, embed: contextualEmbed, pause: async () => {} })
  assert.equal(contextualCalls, 2, 'Unchanged embedding input must reuse its vector')
  const real = await readFile(new URL('../api/_lib/kb.json', import.meta.url), 'utf8')
  let reads = 0
  const load = createKnowledgeLoader(async () => {
    if (++reads === 1) throw new Error('Transient read failure')
    return real
  })
  await assert.rejects(load())
  await Promise.all([load(), load()])
  await load()
  assert.equal(reads, 2)
  const bad = JSON.parse(real)
  bad.vectors[0] = null
  assert.throws(() => validateKnowledge(bad), /Incomplete/)
} finally {
  await rm(directory, { recursive: true, force: true })
}
console.log('Knowledge checks passed: interrupted build preserves publication, checkpoint resumes, complete publish validates, failed loads retry.')
