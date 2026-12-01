import assert from 'node:assert/strict'
import { partById } from '../api/_lib/catalog.js'
import { answerPlannedQuestion, hasComparativeEvidence, planQuestion } from '../api/_lib/questionIntent.js'

const skeletalContext = { system: 'skeletal', region: 'arm-and-hand', partId: null }
assert.deepEqual(planQuestion('What is the largest bone in this region?', { system: 'skeletal', region: null, partId: null }), {
  type: 'reply', answer: 'Add an anatomy reference or name the region you mean.',
})
const muscleContext = { system: 'muscular', region: null, partId: null }

const skeletalCount = planQuestion('What region of the body has the most skeletal parts?', skeletalContext, [])
assert.deepEqual(skeletalCount, { type: 'region-count', system: 'skeletal' })
const skeletalAnswer = answerPlannedQuestion(skeletalCount)
assert.match(skeletalAnswer.answer, /Leg & Foot.*62.*Arm & Hand.*60/)
assert.deepEqual(skeletalAnswer.sources.map(({ title }) => title), ['Leg & Foot', 'Arm & Hand'])
assert.ok(skeletalAnswer.sources.every(({ type }) => type === 'website'))

const history = [
  { role: 'user', content: 'Which body region contains the most parts?' },
  { role: 'assistant', content: 'Leg & Foot has the most listed skeletal parts.' },
  { role: 'user', content: 'How about in muscular?' },
]
const independentFollowup = planQuestion(history.at(-1).content, skeletalContext, history)
assert.deepEqual(independentFollowup, { type: 'rag', context: { system: 'muscular', region: null, partId: null }, scopeRegion: null, scopeTerm: null })

const directMuscleFollowup = planQuestion(
  'How about muscles? The one that contains the most amount of parts.',
  skeletalContext,
  history.slice(0, 2).concat({ role: 'user', content: 'How about muscles? The one that contains the most amount of parts.' }),
)
assert.equal(directMuscleFollowup.type, 'rag')

const biggestBone = answerPlannedQuestion(planQuestion('What region contains the biggest bone?', muscleContext, []))
assert.match(biggestBone.answer, /femur.*longest, heaviest, and strongest bone/i)
assert.match(biggestBone.answer, /Leg & Foot/)
assert.deepEqual(biggestBone.sources.map(({ type }) => type), ['document', 'website'])
assert.equal(biggestBone.sources[0].url, 'https://openstax.org/books/biology-2e/pages/38-1-types-of-skeletal-systems')
assert.equal(partById('skeletal', biggestBone.focus.partId).structure, 'Femur')
assert.equal(partById('skeletal', biggestBone.focus.partId).side, 'right')
assert.equal(biggestBone.sources[1].target.partId, biggestBone.focus.partId)

const largestMuscle = answerPlannedQuestion(planQuestion('Where is the largest muscle?', skeletalContext, []))
assert.match(largestMuscle.answer, /gluteus maximus.*biggest and strongest muscle/i)
assert.deepEqual(largestMuscle.sources.map(({ type }) => type), ['document', 'website'])
assert.equal(partById('muscular', largestMuscle.focus.partId).structure, 'Gluteus maximus muscle')
assert.equal(partById('muscular', largestMuscle.focus.partId).side, 'right')

const scopedBone = planQuestion('What is the biggest bone in the hand?', muscleContext, [])
assert.deepEqual(scopedBone, {
  type: 'rag', scopeRegion: 'arm-and-hand', scopeTerm: 'hand', comparisonTerm: 'biggest', comparisonEntity: 'bone',
  context: { system: 'skeletal', region: 'arm-and-hand', partId: null },
})
const selectedRegion = planQuestion('What is the largest bone in this region?', skeletalContext, [])
assert.deepEqual(selectedRegion, { type: 'reply', answer: 'Add an anatomy reference or name the region you mean.' })
const smallestBone = answerPlannedQuestion(planQuestion('Which is the smallest bone?', skeletalContext, []))
assert.match(smallestBone.answer, /stapes/i)
assert.match(smallestBone.answer, /Head & Neck/)
assert.equal(partById('skeletal', smallestBone.focus.partId).structure, 'Stapes')
assert.equal(partById('skeletal', smallestBone.focus.partId).side, 'right')
assert.equal(smallestBone.sources[1].target.partId, smallestBone.focus.partId)
const unsupported = planQuestion('Which is the smallest muscle?', skeletalContext, [])
assert.equal(unsupported.type, 'rag')
assert.equal(unsupported.comparisonTerm, 'smallest')
assert.equal(hasComparativeEvidence([{ chunk: { title: 'Arm bones', text: 'The hand contains small bones. The pisiform is the smallest bone.' } }], 'smallest', 'bone', 'hand'), true)
const strengthClarification = answerPlannedQuestion(planQuestion('Which is the strongest muscle?', muscleContext, []))
assert.match(strengthClarification.answer, /total force or force relative to size/i)

const explicitSystem = planQuestion('What do muscles do?', skeletalContext, [])
assert.deepEqual(explicitSystem, { type: 'rag', context: { system: 'muscular', region: null, partId: null }, scopeRegion: null, scopeTerm: null })
assert.equal(planQuestion('Explain movement.', skeletalContext).context.system, null, 'viewer model must not scope an unnamed question')
const selectedReference = planQuestion('What does this muscle do in the muscular system?', skeletalContext, [])
assert.deepEqual(selectedReference, { type: 'rag', context: { system: 'muscular', region: null, partId: null }, scopeRegion: null, scopeTerm: null })

const typoSystem = planQuestion('What does this part do in the musuclar system?', skeletalContext, [])
assert.equal(typoSystem.context.system, 'muscular')
assert.equal(planQuestion('What is the largest bone in the leg?', skeletalContext, []).scopeRegion, 'leg-and-foot')
assert.equal(planQuestion('What is the largest bone in the leg?', skeletalContext, []).scopeTerm, 'leg')
assert.deepEqual(planQuestion('Which body region contains the most parts?', muscleContext, []), {
  type: 'reply', answer: 'Do you mean skeletal or muscular parts?',
})
const handCount = planQuestion('How many parts are in the hand region?', skeletalContext, [])
assert.deepEqual(handCount, { type: 'reply', answer: 'Do you mean skeletal or muscular parts?' })

console.log('Question intent checks passed: catalog rankings, system follow-ups, curated superlatives, and selection scope.')
