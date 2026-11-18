import assert from 'node:assert/strict'
import { answerPlannedQuestion, planQuestion } from '../api/_lib/questionIntent.js'

const skeletalContext = { system: 'skeletal', region: 'arm-and-hand', partId: null }
const muscleContext = { system: 'muscular', region: null, partId: null }

const skeletalCount = planQuestion('What region of the body has the most parts?', skeletalContext, [])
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
const followup = planQuestion(history.at(-1).content, skeletalContext, history)
assert.deepEqual(followup, { type: 'region-count', system: 'muscular' })
assert.match(answerPlannedQuestion(followup).answer, /Head & Neck.*173.*Leg & Foot.*158/)

const directMuscleFollowup = planQuestion(
  'How about muscles? The one that contains the most amount of parts.',
  skeletalContext,
  history.slice(0, 2).concat({ role: 'user', content: 'How about muscles? The one that contains the most amount of parts.' }),
)
assert.deepEqual(directMuscleFollowup, { type: 'region-count', system: 'muscular' })

const biggestBone = answerPlannedQuestion(planQuestion('What region contains the biggest bone?', muscleContext, []))
assert.match(biggestBone.answer, /femur.*longest, heaviest, and strongest bone/i)
assert.match(biggestBone.answer, /Leg & Foot/)
assert.deepEqual(biggestBone.sources.map(({ type }) => type), ['document', 'website'])
assert.equal(biggestBone.sources[0].url, 'https://openstax.org/books/biology-2e/pages/38-1-types-of-skeletal-systems')

const largestMuscle = answerPlannedQuestion(planQuestion('Where is the largest muscle?', skeletalContext, []))
assert.match(largestMuscle.answer, /gluteus maximus.*biggest and strongest muscle/i)
assert.deepEqual(largestMuscle.sources.map(({ type }) => type), ['document', 'website'])

const unsupported = answerPlannedQuestion(planQuestion('Which is the smallest bone?', skeletalContext, []))
assert.match(unsupported.answer, /don’t have a verified source/i)
const strengthClarification = answerPlannedQuestion(planQuestion('Which is the strongest muscle?', muscleContext, []))
assert.match(strengthClarification.answer, /total force or force relative to size/i)

const explicitSystem = planQuestion('What do muscles do?', skeletalContext, [])
assert.deepEqual(explicitSystem, { type: 'rag', context: { system: 'muscular', region: null, partId: null } })
const selectedReference = planQuestion('What does this muscle do in the muscular system?', skeletalContext, [])
assert.deepEqual(selectedReference, { type: 'rag', context: skeletalContext })

console.log('Question intent checks passed: catalog rankings, system follow-ups, curated superlatives, and selection scope.')
