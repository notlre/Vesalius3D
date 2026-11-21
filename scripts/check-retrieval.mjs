import { readFile } from 'node:fs/promises'
import { parseEnv } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'
import benchmark from '../tests/fixtures/rag-benchmark.json' with { type: 'json' }
import { embed } from '../api/_lib/gemini.js'
import { loadKnowledge, retrieve } from '../api/_lib/retrieve.js'
import { hasComparativeEvidence, planQuestion } from '../api/_lib/questionIntent.js'
import { resolveSubject } from '../api/_lib/subject.js'

const local = parseEnv(await readFile('.env.local', 'utf8'))
for (const [key, value] of Object.entries(local)) process.env[key] ??= value
const kb = await loadKnowledge()
let failures = 0
let expectedTitles = 0
let retrievedExpectedTitles = 0
let expectedAbstentions = 0
let successfulAbstentions = 0

for (const sample of benchmark.retrievalCases) {
  const context = { system: sample.system, region: null, partId: null }
  const messages = [{ role: 'user', content: sample.question }]
  const plan = planQuestion(sample.question, context, messages)
  const queryContext = plan.context ?? context
  const subject = resolveSubject(sample.question, queryContext, kb.chunks, messages)
  const matches = subject.clarification ? [] : retrieve(kb, await embed(subject.query), {
    system: queryContext.system,
    question: sample.question,
    subject,
    scopeRegion: sample.scopeRegion ?? plan.scopeRegion,
  })
  const expected = sample.expected
  const titleMatches = expected === null
    ? matches.length === 0
    : expected.every((title) => matches.some(({ chunk }) => chunk.title.toLowerCase().includes(title.toLowerCase())))
  const scopeMatches = !sample.scopeRegion || matches.every(({ chunk }) => chunk.kind === 'document' || chunk.region === sample.scopeRegion)
  const forbiddenMatches = (sample.forbidTitles ?? []).every((title) => !matches.some(({ chunk }) => chunk.title.toLowerCase().includes(title.toLowerCase())))
  const evidence = sample.comparisonTerm
    ? hasComparativeEvidence(matches, sample.comparisonTerm, sample.comparisonEntity, sample.scopeTerm ?? plan.scopeTerm)
    : null
  const evidenceMatches = sample.comparisonEvidence == null || evidence === sample.comparisonEvidence
  const pass = titleMatches && scopeMatches && forbiddenMatches && evidenceMatches
  if (!pass) failures++
  if (expected?.length) {
    for (const title of expected) {
      expectedTitles++
      if (matches.some(({ chunk }) => chunk.title.toLowerCase().includes(title.toLowerCase()))) retrievedExpectedTitles++
    }
  }
  if (expected === null) {
    expectedAbstentions++
    if (!matches.length) successfulAbstentions++
  }
  console.log(JSON.stringify({
    id: sample.question,
    pass,
    expected: expected ?? 'abstain',
    comparisonEvidence: evidence,
    results: matches.map(({ chunk, score }) => ({ title: chunk.title, score: Number(score.toFixed(3)) })),
  }))
  await delay(1200)
}

const recallAt5 = expectedTitles ? retrievedExpectedTitles / expectedTitles : 1
const abstentionAccuracy = expectedAbstentions ? successfulAbstentions / expectedAbstentions : 1
console.log(JSON.stringify({
  cases: benchmark.retrievalCases.length,
  recallAt5: Number(recallAt5.toFixed(3)),
  unsupportedAbstentionAccuracy: Number(abstentionAccuracy.toFixed(3)),
  failures,
}))
if (failures) throw new Error(`${failures} retrieval benchmark checks failed.`)
