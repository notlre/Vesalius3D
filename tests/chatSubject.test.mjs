import assert from 'node:assert/strict'
import { buildChunks } from '../api/_lib/catalog.js'
import { resolveSubject } from '../api/_lib/subject.js'
import { loadKnowledge, retrieve } from '../api/_lib/retrieve.js'
import { chatHistory } from '../src/utils/chatHistory.js'

const chunks = buildChunks()
const region = (id, system = 'skeletal') => ({ system, region: id, partId: null })
const head = region('head-and-neck')
const chest = chunks.find((chunk) => chunk.kind === 'region' && chunk.system === 'skeletal' && chunk.title.includes('Chest'))
const leg = chunks.find((chunk) => chunk.kind === 'region' && chunk.system === 'skeletal' && chunk.title.includes('Leg'))
const solve = (question, context, messages) => resolveSubject(question, context, chunks, messages)
assert.match(solve('what is this parts function?', head).clarification, /no individual part/)
assert.match(solve('what part is this?', region(chest.region)).clarification, /no individual part/)
assert.equal(solve('how about this?', region(leg.region)).anchor.id, leg.id)
assert.match(solve('what is this part? and what does it do in musuclar system', region(leg.region)).clarification, /muscular system/)
assert.match(solve('how about this?', { system: 'skeletal' }).clarification, /No individual part or region/)
const femur = chunks.find((chunk) => chunk.structure === 'Femur' && chunk.side === 'left')
const selected = { system: femur.system, region: femur.region, partId: femur.partId }
assert.equal(solve('its function?', selected).anchor.id, femur.id)
assert.equal(solve('What does the hyoid bone do?', selected).anchor.structure, 'Hyoid bone')
assert.equal(solve('What does this hyoid do?', selected).anchor.structure, 'Hyoid bone')
assert.equal(solve('What does this atlas do?', selected).anchor.structure, 'Atlas (C1)')
assert.equal(solve('How about this?', region(leg.region), [{ role: 'user', content: 'What is the hyoid bone?' }, { role: 'user', content: 'How about this?' }]).anchor.id, leg.id)
assert.equal(solve('Who won the NBA finals?', selected).anchor, undefined)
const prior = [{ role: 'user', content: 'What does the femur do?' }, { role: 'user', content: 'What about its function?' }]
assert.equal(solve(prior[1].content, { system: 'skeletal' }, prior).anchor.structure, 'Femur')
const history = [
  { role: 'user', content: 'old head', selectionKey: 'head', complete: true },
  { role: 'assistant', content: 'old answer', selectionKey: 'head', complete: true },
  { role: 'user', content: 'leg', selectionKey: 'leg', complete: true },
]
assert.deepEqual(chatHistory(history, 'head'), [])
assert.deepEqual(chatHistory(history, 'leg'), [{ role: 'user', content: 'leg' }])
const kb = await loadKnowledge()
const unrelated = kb.chunks.findIndex((chunk) => chunk.structure === 'Hyoid bone')
const results = retrieve(kb, kb.vectors[unrelated], { system: 'skeletal', anchor: leg })
assert.equal(results[0].chunk.id, leg.id)
assert.ok(results.every(({ chunk }) => chunk.kind === 'document' || chunk.region === leg.region))
const partResults = retrieve(kb, kb.vectors[unrelated], { ...selected, anchor: femur, side: 'left' })
assert.equal(partResults[0].chunk.id, femur.id)
console.log('Subject checks passed: region/part ambiguity, system changes, explicit names, follow-ups, reset and anchored retrieval.')
