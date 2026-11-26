import assert from 'node:assert/strict'
import { buildChunks } from '../api/_lib/catalog.js'
import { resolveSubject } from '../api/_lib/subject.js'
import { loadKnowledge, retrieve, NAMED_MIN_SCORE } from '../api/_lib/retrieve.js'
import { normalize } from '../api/_lib/gemini.js'
import { orderReferenceSuggestions, referenceCatalog, referenceKey } from '../src/utils/chatReferences.js'

const chunks = buildChunks()
const catalog = referenceCatalog()
assert.deepEqual(new Set(catalog.map(({ kind }) => kind)), new Set(['model', 'region', 'part']))
assert.ok(catalog.some(({ kind, system }) => kind === 'model' && system === 'skeletal'))
assert.ok(catalog.some(({ kind, system }) => kind === 'model' && system === 'muscular'))
const selectedFemur = catalog.find(({ kind, system, label }) => kind === 'part' && system === 'skeletal' && label.startsWith('Femur (right)'))
const orderedReferences = orderReferenceSuggestions(catalog, { system: 'skeletal', region: 'leg-and-foot' }, { id: selectedFemur.partId, region: selectedFemur.region })
assert.deepEqual(orderedReferences.slice(0, 3).map(referenceKey), [
  referenceKey(selectedFemur),
  'region:skeletal:leg-and-foot',
  'model:skeletal',
])
const region = (id, system = 'skeletal') => ({ system, region: id, partId: null })
const head = region('head-and-neck')
const chest = chunks.find((chunk) => chunk.kind === 'region' && chunk.system === 'skeletal' && chunk.title.includes('Chest'))
const leg = chunks.find((chunk) => chunk.kind === 'region' && chunk.system === 'skeletal' && chunk.title.includes('Leg'))
const solve = (question, context, messages, references = []) => resolveSubject(question, context, chunks, messages, references)
assert.match(solve('what is this parts function?', head).clarification, /Add an anatomy reference/)
assert.match(solve('what part is this?', region(chest.region)).clarification, /Add an anatomy reference/)
assert.match(solve('how about this?', region(leg.region)).clarification, /Add an anatomy reference/)
assert.match(solve('what is this part? and what does it do in musuclar system', region(leg.region)).clarification, /Add an anatomy reference/)
assert.match(solve('how about this?', { system: 'skeletal' }).clarification, /Add an anatomy reference/)
assert.equal(solve('What does the radius do?', { system: 'muscular' }).targets[0].system, 'skeletal')
assert.match(solve('Describe the Chest & Upper Back region.', { system: 'skeletal' }).clarification, /Which system do you mean/)
const femur = chunks.find((chunk) => chunk.structure === 'Femur' && chunk.side === 'left')
const selected = { system: femur.system, region: femur.region, partId: femur.partId }
assert.match(solve('its function?', selected).clarification, /Add an anatomy reference/)
assert.equal(solve('What does the hyoid bone do?', selected).targets[0].structure, 'Hyoid bone')
assert.equal(solve('What does this hyoid do?', selected).targets[0].structure, 'Hyoid bone')
assert.equal(solve('What does this atlas do?', selected).targets[0].structure, 'Atlas (C1)')
assert.equal(solve('Tell me about the fumer bone', selected).targets[0].structure, 'Femur')
assert.equal(solve('What does the kneecap do?', selected).targets[0].structure, 'Patella')
assert.equal(solve('What does the femur do in the muscular system?', selected).targets[0].structure, 'Femur')
assert.equal(solve('Explain the femur in the muscular system', { system: 'muscular' }).targets[0].structure, 'Femur')
assert.equal(solve('What are the muscles that move the shoulder?', { system: 'muscular' }).kind, 'general')
assert.equal(solve('What is the bone that protects the brain?', { system: 'skeletal' }).kind, 'general')
assert.equal(solve('What are the bones in the leg that support weight?', { system: 'skeletal' }).kind, 'general')
assert.equal(solve('Is it true that humans have 206 bones?', { system: 'skeletal' }).kind, 'general')
assert.equal(solve('Why is it important to have bones?', { system: 'skeletal' }).kind, 'general')
assert.equal(solve('How about this?', region(leg.region), [{ role: 'user', content: 'What is the hyoid bone?' }, { role: 'user', content: 'How about this?' }]).targets[0].structure, 'Hyoid bone')
assert.match(solve('How about this?', region(leg.region), [{ role: 'user', content: 'Explain movement.' }, { role: 'user', content: 'How about this?' }]).clarification, /Add an anatomy reference/)
assert.equal(solve('What is its function?', selected, [], [{ kind: 'part', system: 'skeletal', partId: femur.partId }]).targets[0].id, femur.id)
assert.equal(solve('What is its function?', selected, [], [{ kind: 'model', system: 'skeletal' }]).models[0].kind, 'model')
assert.equal(solve('Who won the NBA finals?', selected).kind, 'general')
const prior = [{ role: 'user', content: 'What does the femur do?' }, { role: 'user', content: 'What about its function?' }]
assert.equal(solve(prior[1].content, { system: 'skeletal' }, prior).targets[0].structure, 'Femur')
const kb = await loadKnowledge()
const unrelated = kb.chunks.findIndex((chunk) => chunk.structure === 'Hyoid bone')
const regionRef = { kind: 'region', system: 'skeletal', region: leg.region }
const results = retrieve(kb, kb.vectors[unrelated], { system: 'skeletal', subject: solve('how about this?', region(leg.region), [], [regionRef]) })
assert.equal(results[0].chunk.id, leg.id)
assert.ok(results.every(({ chunk }) => chunk.kind === 'document' || chunk.region === leg.region))
const femurRef = { kind: 'part', system: 'skeletal', partId: femur.partId }
const partResults = retrieve(kb, kb.vectors[unrelated], { ...selected, subject: solve('its function?', selected, [], [femurRef]), side: 'left' })
assert.equal(partResults[0].chunk.id, femur.id)
assert.equal(partResults[0].pinned, true)
assert.notEqual(partResults[0].score, 1)
const rightFemur = chunks.find((chunk) => chunk.kind === 'part' && chunk.structure === 'Femur' && chunk.side === 'right')
const rightFemurRef = { kind: 'part', system: 'skeletal', partId: rightFemur.partId }
const muscleIndex = kb.chunks.findIndex((chunk) => chunk.system === 'muscular' && chunk.region === rightFemur.region && chunk.kind === 'part')
const crossSystem = retrieve(kb, kb.vectors[muscleIndex], {
  system: 'both', question: 'Which muscles connect to this bone?',
  subject: solve('Which muscles connect to this bone?', selected, [], [rightFemurRef]),
})
assert.ok(crossSystem.some(({ chunk }) => chunk.id === rightFemur.id))
assert.ok(crossSystem.some(({ chunk }) => chunk.system === 'muscular' && chunk.region === rightFemur.region))
const comparison = solve('Compare the femur and humerus', { system: 'skeletal' })
assert.equal(comparison.kind, 'multiple')
assert.deepEqual(comparison.targets.map(({ structure }) => structure).sort(), ['Femur', 'Humerus'])
const numbered = solve('Explain this hip bone #3', { system: 'skeletal' })
assert.equal(numbered.targets[0].title, 'Hip bone (right) #3')
assert.deepEqual(solve('Compare left and right femur', { system: 'skeletal' }).targets.map(({ side }) => side).sort(), ['left', 'right'])
const unrelatedVector = kb.vectors[unrelated].map((value) => -value)
assert.deepEqual(retrieve(kb, unrelatedVector, { system: 'skeletal', subject: solve('What is the radius of the Sun?', { system: 'skeletal' }) }), [])
const a = kb.chunks.findIndex(({ structure }) => structure === 'Femur')
const b = kb.chunks.findIndex(({ structure }) => structure === 'Humerus')
const combined = kb.vectors[a].map((value, i) => value + kb.vectors[b][i])
const both = retrieve(kb, combined, { system: 'skeletal', subject: comparison })
assert.ok(both.some(({ chunk }) => chunk.structure === 'Femur'))
assert.ok(both.some(({ chunk }) => chunk.structure === 'Humerus'))
const radius = solve('What is the radius of the Sun?', { system: 'skeletal' })
const radiusIndex = kb.chunks.findIndex(({ id }) => id === radius.targets[0].id)
const unit = normalize(kb.vectors[radiusIndex])
const orthogonal = normalize(unit.map((value, i) => Number(i === 0) - unit[0] * value))
const borderline = unit.map((value, i) => 0.55 * value + Math.sqrt(1 - 0.55 ** 2) * orthogonal[i])
assert.ok(NAMED_MIN_SCORE > 0.55)
assert.deepEqual(retrieve(kb, borderline, { system: 'skeletal', subject: radius }), [])
console.log('Subject checks passed: region/part ambiguity, system changes, explicit names, follow-ups, reset and anchored retrieval.')
