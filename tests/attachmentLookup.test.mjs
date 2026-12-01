import assert from 'node:assert/strict'
import { buildChunks, partById } from '../api/_lib/catalog.js'
import {
  attachmentEdges, attachmentEvidenceCounts, attachmentEvidenceLedger,
  attachmentSourceChunks, buildAttachmentEvidence,
} from '../api/_lib/attachmentEvidence.js'
import {
  addAttachmentEvidence, attachmentReply, directAttachmentResult, planAttachmentLookup,
} from '../api/_lib/attachmentLookup.js'
import { resolveSubject } from '../api/_lib/subject.js'
import { loadKnowledge } from '../api/_lib/retrieve.js'
import { handleChat } from '../api/chat.js'
import { MEDICAL_REPLY, NOT_COVERED } from '../api/_lib/prompt.js'
import { readEvents } from '../src/utils/chatStream.js'

const chunks = buildChunks()
const subject = (question, system = 'skeletal', references = []) => resolveSubject(
  question, { system, region: null, partId: null }, chunks, [], references,
)
const lookup = (question, system = 'skeletal', references = []) => directAttachmentResult(question, subject(question, system, references))

assert.deepEqual(attachmentEvidenceCounts, {
  muscularAttachmentDescriptions: 43, reviewedStatements: 85, supportedEdges: 95,
})
const attachmentReviews = attachmentEvidenceLedger.filter(({ field, system }) => system === 'muscular' && field === 'Attachments')
assert.equal(attachmentReviews.length, 43)
for (const review of attachmentReviews) {
  assert.ok(review.quote)
  assert.ok(review.sourceChunkIds.length)
  for (const id of review.sourceChunkIds) assert.ok(attachmentSourceChunks.get(id).text.includes(review.quote))
}
assert.ok(attachmentEvidenceLedger.some(({ structure, quote }) => structure === 'Hyoglossus muscle' && quote === 'Thin muscle from the hyoid to the tongue that helps depress the tongue.'))
assert.ok(attachmentEvidenceLedger.some(({ structure, quote }) => structure === 'Sternohyoid muscle' && quote === 'Strap muscle from sternum to hyoid that lowers the hyoid after swallowing.'))
assert.ok(attachmentEvidenceLedger.some(({ structure, field, disposition }) => structure === 'Pubococcygeus muscle' && field === 'description' && disposition === 'omitted'))
assert.ok(attachmentEvidenceLedger.some(({ structure, field, disposition }) => structure === 'Temporalis muscle' && field === 'Attachments' && disposition === 'included or partial'))
assert.ok(attachmentEdges.some(({ muscle, bone }) => muscle.structure === 'Temporalis muscle' && bone.structure === 'Mandible'))
assert.ok(!attachmentEdges.some(({ muscle, bone }) => muscle.structure === 'Iliacus muscle' && bone.structure === 'Femur'))
assert.ok(!attachmentEdges.some(({ muscle, bone }) => muscle.structure === 'Tibialis posterior muscle' && bone.structure === 'Navicular bone'))

for (const edge of attachmentEdges) {
  for (const endpoint of [edge.muscle, edge.bone]) {
    const catalogPart = partById(endpoint.system, endpoint.partId)
    assert.ok(catalogPart)
    assert.equal(endpoint.id, `${endpoint.system}:part:${catalogPart.id}`)
    assert.equal(endpoint.structure, catalogPart.structure)
    assert.equal(endpoint.region, catalogPart.region)
    assert.equal(endpoint.side, catalogPart.side)
  }
  assert.ok(['attachment', 'origin', 'insertion'].includes(edge.endpointRole))
  assert.ok(edge.evidenceStatements.length)
  for (const { quote } of edge.evidenceStatements) {
    assert.ok(edge.sourceIds.some((id) => attachmentSourceChunks.get(id).text.includes(quote)))
  }
}

const replaceChunk = (id, replacement) => chunks.map((chunk) => chunk.id === id ? replacement(chunk) : chunk)
const serratus = chunks.find(({ structure, side }) => structure === 'Serratus anterior muscle' && side === 'right')
assert.throws(() => buildAttachmentEvidence(replaceChunk(serratus.id, (chunk) => ({
  ...chunk, text: chunk.text.replace('Runs from the upper ribs to the anterior surface of the medial scapular border.', 'Changed source text.'),
}))), /fixed quote missing from source chunk/)
const scapula = chunks.find(({ system, structure, side }) => system === 'skeletal' && structure === 'Scapula' && side === 'right')
assert.throws(() => buildAttachmentEvidence(chunks.filter(({ id }) => id !== scapula.id)), /missing catalog target Scapula/)
assert.throws(() => buildAttachmentEvidence(replaceChunk(scapula.id, (chunk) => ({ ...chunk, partId: 999999 }))), /invalid catalog identity/)
assert.throws(() => buildAttachmentEvidence(replaceChunk(scapula.id, (chunk) => ({
  ...chunk, text: chunk.text.replace('the spine, acromion, and coracoid provide attachments', 'the scapula provides attachments'),
}))), /resolved to 0 parts/)

const scapulaResult = lookup('Show me the muscles that are connected to scapula', 'skeletal')
assert.equal(scapulaResult.related.length, 8)
assert.deepEqual(scapulaResult.related.map(({ label }) => label).sort(), [
  'Acromial part of deltoid muscle (right)', 'Levator scapulae (right)', 'Long head of triceps brachii (right)',
  'Scapular spinal part of deltoid muscle (right)', 'Serratus anterior muscle (right)', 'Short head of biceps brachii (right)',
  'Teres major muscle (right)', 'Teres minor muscle (right)',
].sort())
assert.match(scapulaResult.answer, /Using the right side for unsided paired anatomy/)
assert.match(scapulaResult.answer, /examples supported by current sources, not a complete list/)
assert.equal(scapulaResult.focus, null)
assert.equal(scapulaResult.focusGroup.system, 'muscular')
assert.equal(scapulaResult.focusGroup.partIds.length, 4)
assert.ok(scapulaResult.related.every(({ relation, sourceNumbers }) => relation === 'attachment' && sourceNumbers.length > 0))
assert.ok(scapulaResult.related.every(({ sourceNumbers }) => sourceNumbers.every((number) => Number.isInteger(number) && number > 0 && number <= scapulaResult.sources.length)))
assert.ok(scapulaResult.sources.every(({ number }, index) => number === index + 1))
assert.ok(scapulaResult.sources.every(({ target, url }) => target?.partId != null && url.startsWith('/explore?')))
assert.ok(scapulaResult.sources.some(({ reference }) => reference?.url?.startsWith('https://')))

const humerus = lookup('Which muscles attach to the humerus?')
assert.ok(humerus.related.some(({ label }) => label === 'Brachialis muscle (right)'))
const tibia = lookup('Which muscles attach to the tibia?')
assert.ok(tibia.related.some(({ label }) => label === 'Semitendinosus muscle (right)'))
assert.ok(tibia.related.some(({ label }) => label === 'Soleus muscle (right)'))
const reverseBrachialis = lookup('Show me the bones that connect to brachialis muscle', 'muscular')
assert.deepEqual(reverseBrachialis.related.map(({ label }) => label).sort(), ['Humerus (right)', 'Ulna (right)'])
assert.equal(reverseBrachialis.focusGroup.partIds.length, 2)
const reverseSerratus = lookup('Which bone is serratus anterior muscle attached to?', 'muscular')
assert.deepEqual(reverseSerratus.related.map(({ label }) => label), ['Scapula (right)'])

const singularOriginate = lookup('Which bone does the lateral head of triceps brachii originate from?', 'muscular')
assert.deepEqual(singularOriginate.related.map(({ label }) => label), ['Humerus (right)'])
const insertion = lookup('Which bone does the short head of biceps brachii insert on?', 'muscular')
assert.deepEqual(insertion.related.map(({ label }) => label), ['Radius (right)'])
const unreviewedOrigin = lookup('Which muscles originate from the scapula?')
assert.deepEqual(unreviewedOrigin.related.map(({ label }) => label), ['Short head of biceps brachii (right)'])
const unreviewedInsertion = lookup('Which muscles insert on the tibia?')
assert.equal(unreviewedInsertion.related, undefined)
assert.match(unreviewedInsertion.answer, /do not establish a supported/)
const tibialisPosterior = lookup('Which bone is tibialis posterior muscle attached to?', 'muscular')
assert.equal(tibialisPosterior.related, undefined)
assert.match(tibialisPosterior.answer, /do not establish a supported/)

const leftScapula = chunks.find(({ system, structure, side }) => system === 'skeletal' && structure === 'Scapula' && side === 'left')
const typedLeft = lookup('Which muscles attach to the left scapula?')
assert.ok(typedLeft.related.every(({ label }) => label.endsWith('(left)')))
assert.ok(!typedLeft.answer.includes('Using the right side'))
const referencedLeft = lookup('Which muscles attach to the scapula?', 'skeletal', [
  { kind: 'part', system: 'skeletal', partId: leftScapula.partId },
])
assert.ok(referencedLeft.related.every(({ label }) => label.endsWith('(left)')))
assert.match(referencedLeft.answer, /Using the referenced left side/)
const mixedSide = lookup('Which muscles attach to the left scapula and femur?')
assert.match(mixedSide.answer, /Using the right side for unsided paired anatomy/)
assert.ok(mixedSide.related.some(({ label }) => label.endsWith('(left)')))
assert.ok(mixedSide.related.some(({ label }) => label.endsWith('(right)')))

const withoutNavigation = lookup('Which muscles attach to the scapula? Do not show them')
assert.ok(withoutNavigation.related.length)
assert.equal(withoutNavigation.focusGroup, undefined)
const negatedDisplayWithExplanation = directAttachmentResult(
  'Do not show the muscles; explain their attachments to scapula', subject('Do not show the muscles; explain their attachments to scapula'),
)
assert.equal(negatedDisplayWithExplanation.plan.kind, 'attachment')
assert.equal(negatedDisplayWithExplanation.plan.pure, false)
assert.equal(negatedDisplayWithExplanation.plan.hasExplicitShow, false)
const explainAndShow = 'Explain the function of muscles attached to scapula and show them.'
const explainAndShowPlan = planAttachmentLookup(explainAndShow, subject(explainAndShow))
assert.equal(explainAndShowPlan.pure, false)
assert.equal(explainAndShowPlan.hasExplicitShow, true)
const negativeRelationship = lookup('Which muscles do not attach to scapula?')
assert.equal(negativeRelationship.related, undefined)
assert.equal(negativeRelationship.focus, null)
assert.match(negativeRelationship.answer, /not that relationship/)
assert.equal(planAttachmentLookup('Why does the hyoid bone not attach to any other bone?', subject('Why does the hyoid bone not attach to any other bone?')), null)
assert.equal(planAttachmentLookup('Which ribs do not attach directly to the sternum?', subject('Which ribs do not attach directly to the sternum?')), null)
const unsupportedMovement = lookup('Which muscles stabilize the scapula?')
assert.equal(unsupportedMovement.related, undefined)
assert.equal(unsupportedMovement.focusGroup, undefined)
assert.equal(planAttachmentLookup('Explain joint anatomy.', subject('Explain joint anatomy.')), null)
assert.equal(planAttachmentLookup('What do tendons do?', subject('What do tendons do?')), null)
assert.equal(planAttachmentLookup('How do tendons attach muscles to bones?', subject('How do tendons attach muscles to bones?')), null)
const showFemur = lookup('Show the femur')
assert.equal(partById(showFemur.focus.system, showFemur.focus.partId).side, 'right')
assert.equal(showFemur.focusGroup, undefined)
const showLeftFemur = lookup('Show the left femur')
assert.equal(partById(showLeftFemur.focus.system, showLeftFemur.focus.partId).side, 'left')
assert.equal(lookup('What is the scapula?'), null)

const regionLookup = lookup('Which muscles attach to bones in this region?', 'skeletal', [
  { kind: 'region', system: 'skeletal', region: 'chest-and-upper-back' },
])
assert.ok(regionLookup.related.length)
const modelQuestion = 'Which muscles attach to bones in this model?'
const modelSubject = subject(modelQuestion, 'skeletal', [{ kind: 'model', system: 'skeletal' }])
const modelPlan = planAttachmentLookup(modelQuestion, modelSubject)
assert.equal(modelPlan.kind, 'attachment')
assert.equal(modelPlan.pure, true)
const capped = attachmentReply({ ...modelPlan, question: modelQuestion })
assert.equal(capped.related.length, 12)
assert.match(capped.answer, /limited to 12 results/)
assert.ok(capped.related.every(({ target }) => partById(target.system, target.partId)))

const mixedResult = {
  answer: 'The scapula contributes to shoulder movement. [1]', focus: null,
  sources: [{ number: 1, type: 'document', title: 'Approved PDF', url: '/sources/test.pdf#page=8', page: 8 }],
}
const mixedPlan = planAttachmentLookup('Explain how muscles attach to the scapula.', subject('Explain how muscles attach to the scapula.'))
const enriched = addAttachmentEvidence(mixedResult, mixedPlan)
assert.ok(enriched.related?.length)
assert.match(enriched.answer, /reviewed sources support these attachment examples/)
assert.equal(enriched.focusGroup, undefined)
assert.equal(enriched.sources[0].page, 8)
assert.equal(enriched.sources[0].url, '/sources/test.pdf#page=8')

const kb = await loadKnowledge()
const scapulaIndex = kb.chunks.findIndex(({ system, structure, side, kind }) => system === 'skeletal' && structure === 'Scapula' && side === 'right' && kind === 'part')
assert.notEqual(scapulaIndex, -1)
const originalFetch = globalThis.fetch
const envBefore = Object.fromEntries(['GEMINI_API_KEY', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'CHAT_ENABLED', 'GEMINI_QUOTA_NAMESPACE', 'SUPABASE_URL', 'SUPABASE_ANON_KEY']
  .map((key) => [key, process.env[key]]))
Object.assign(process.env, {
  GEMINI_API_KEY: 'offline-test-key', UPSTASH_REDIS_REST_URL: 'https://redis.test',
  UPSTASH_REDIS_REST_TOKEN: 'offline-test-token', CHAT_ENABLED: 'true', GEMINI_QUOTA_NAMESPACE: 'offline-test',
  SUPABASE_URL: 'https://auth.test', SUPABASE_ANON_KEY: 'offline-anon-key',
})
let providerCalls = []
let embedVector = kb.vectors[scapulaIndex]
let generationResult = { medical: false, answer: 'The scapula anchors shoulder muscles. [1]', citations: [1], focus: 0 }
let failMethod = null
let abortOnEmbed = null
const sse = (value) => new Response(new ReadableStream({
  start(controller) {
    controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] }, finishReason: 'STOP' }] })}\n\n`))
    controller.close()
  },
}))
const request = (payload, signal) => new Request('https://app.test/api/chat', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer offline-jwt' }, body: JSON.stringify(payload), signal,
})
const outputFor = async (response) => {
  const events = []
  if (response.body) await readEvents(response.body, (event) => events.push(event))
  return events
}

globalThis.fetch = async (url, options) => {
  const endpoint = String(url)
  if (endpoint === 'https://auth.test/auth/v1/user') return Response.json({ id: 'offline-user', email: 'student@vesalius.test' })
  if (endpoint === 'https://redis.test') return Response.json({ result: 1 })
  if (endpoint.includes(':embedContent')) {
    providerCalls.push('embed')
    if (abortOnEmbed) abortOnEmbed.abort()
    if (failMethod === 'embed') return Response.json({}, { status: 429 })
    return Response.json({ embedding: { values: embedVector } })
  }
  if (endpoint.includes(':streamGenerateContent')) {
    providerCalls.push('generate')
    if (failMethod === 'generate') return Response.json({}, { status: 503 })
    return sse(generationResult)
  }
  throw new Error(`Network access blocked in attachment test: ${endpoint}`)
}

try {
  const directResponse = await handleChat(request({
    messages: [{ role: 'user', content: 'Show me the muscles connected to scapula' }], context: { system: 'skeletal' },
  }))
  const directEvents = await outputFor(directResponse)
  assert.equal(directResponse.status, 200)
  assert.equal(directEvents.at(-1).value.related.length, 8)
  assert.ok(directEvents.at(-1).value.focusGroup)
  assert.deepEqual(providerCalls, [])

  const medicalResponse = await handleChat(request({
    messages: [{ role: 'user', content: 'Show muscles attached to scapula, and what exercises should I do for my shoulder pain?' }],
    context: { system: 'skeletal' },
  }))
  const medicalEvents = await outputFor(medicalResponse)
  assert.equal(medicalEvents.at(-1).value.answer, MEDICAL_REPLY)
  assert.equal(medicalEvents.at(-1).value.related, undefined)
  assert.deepEqual(providerCalls, [])

  const mixedResponse = await handleChat(request({
    messages: [{ role: 'user', content: 'Explain how muscles attach to scapula and support shoulder movement.' }],
    context: { system: 'skeletal' },
  }))
  const mixedEvents = await outputFor(mixedResponse)
  assert.equal(mixedResponse.status, 200)
  assert.equal(mixedEvents.at(-1).type, 'result')
  assert.ok(mixedEvents.at(-1).value.related.length)
  assert.equal(mixedEvents.at(-1).value.focusGroup, undefined)
  assert.deepEqual(providerCalls, ['embed', 'generate'])

  providerCalls = []
  generationResult = { medical: false, answer: 'The scapula anchors shoulder muscles. [1]', citations: [1], focus: 0 }
  const explainAndShowResponse = await handleChat(request({
    messages: [{ role: 'user', content: explainAndShow }], context: { system: 'skeletal' },
  }))
  const explainAndShowEvents = await outputFor(explainAndShowResponse)
  assert.equal(explainAndShowResponse.status, 200)
  assert.equal(explainAndShowEvents.at(-1).type, 'result')
  assert.ok(explainAndShowEvents.at(-1).value.related.length)
  assert.equal(explainAndShowEvents.at(-1).value.focus, null)
  assert.ok(explainAndShowEvents.at(-1).value.focusGroup)
  assert.deepEqual(providerCalls, ['embed', 'generate'])

  providerCalls = []
  const doNotShowResponse = await handleChat(request({
    messages: [{ role: 'user', content: 'Do not show the muscles; explain their attachments to scapula' }],
    context: { system: 'skeletal' },
  }))
  const doNotShowEvents = await outputFor(doNotShowResponse)
  assert.ok(doNotShowEvents.at(-1).value.related.length)
  assert.equal(doNotShowEvents.at(-1).value.focusGroup, undefined)
  assert.deepEqual(providerCalls, ['embed', 'generate'])

  providerCalls = []
  failMethod = 'embed'
  const embedFailure = await handleChat(request({
    messages: [{ role: 'user', content: 'Explain how the scapula attachment supports movement.' }], context: { system: 'skeletal' },
  }))
  assert.equal(embedFailure.status, 429)
  assert.deepEqual(providerCalls, ['embed'])

  providerCalls = []
  failMethod = 'generate'
  const generationFailure = await handleChat(request({
    messages: [{ role: 'user', content: 'Explain how the scapula attachment supports movement.' }], context: { system: 'skeletal' },
  }))
  assert.equal(generationFailure.status, 200)
  const generationFailureEvents = await outputFor(generationFailure)
  assert.deepEqual(generationFailureEvents.map(({ type }) => type), ['status', 'error'])
  assert.match(generationFailureEvents.at(-1).value, /AI service is unavailable/i)
  assert.deepEqual(providerCalls, ['embed', 'generate', 'generate'])

  providerCalls = []
  failMethod = null
  generationResult = { medical: false, answer: 'Invalid citation [99].', focus: 0 }
  const invalidOutput = await handleChat(request({
    messages: [{ role: 'user', content: explainAndShow }], context: { system: 'skeletal' },
  }))
  const invalidEvents = await outputFor(invalidOutput)
  assert.equal(invalidEvents.at(-1).type, 'result')
  assert.equal(invalidEvents.at(-1).value.answer, NOT_COVERED)
  assert.equal(invalidEvents.at(-1).value.related, undefined)
  assert.equal(invalidEvents.at(-1).value.focusGroup, undefined)

  providerCalls = []
  generationResult = { medical: false, answer: 'The scapula anchors shoulder muscles. [1]', citations: [1], focus: 0 }
  const abortController = new AbortController()
  abortOnEmbed = abortController
  const cancelled = await handleChat(request({
    messages: [{ role: 'user', content: 'Explain how the scapula attachment supports movement.' }], context: { system: 'skeletal' },
  }, abortController.signal))
  assert.equal(cancelled.status, 503)
  assert.deepEqual(providerCalls, ['embed'])
} finally {
  globalThis.fetch = originalFetch
  for (const [key, value] of Object.entries(envBefore)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
}

console.log('Attachment checks passed: reviewed evidence, route semantics, citations, side handling, caps, policy, and mocked provider call limits.')
