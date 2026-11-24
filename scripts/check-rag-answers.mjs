import { geminiEvents } from '../api/_lib/stream.js'
import { schema } from '../api/chat.js'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import policy from '../tests/fixtures/rag-policy.json' with { type: 'json' }
import benchmark from '../tests/fixtures/rag-benchmark.json' with { type: 'json' }
import { gemini, TEXT_MODEL } from '../api/_lib/gemini.js'
import { makePrompt, validateAnswer, MEDICAL_REPLY } from '../api/_lib/prompt.js'
import { retrieve } from '../api/_lib/retrieve.js'
import { createHash } from 'node:crypto'
import { EMBEDDING_MODEL, EMBEDDING_DIMS } from '../api/_lib/gemini.js'
import { resolveSubject } from '../api/_lib/subject.js'

// Generation review reuses retrieval query vectors; this script never requests embeddings.
const directory = 'tmp/rag-evaluation'
await mkdir(directory, { recursive: true })
const kb = JSON.parse(await readFile('api/_lib/kb.json', 'utf8'))
let queries = JSON.parse(await readFile(`${directory}/queries.json`, 'utf8'))
const cases = benchmark.retrievalCases.filter((sample) => sample.expectedEvidence).slice(0, 10).concat(policy)
const outputPath = `${directory}/answers.json`
let results = []
try { results = JSON.parse(await readFile(outputPath, 'utf8')) } catch (error) { if (error.code !== 'ENOENT') throw error }
const budgetPath = `${directory}/generation-budget.json`
let budget = { calls: 0 }
try { budget = JSON.parse(await readFile(budgetPath, 'utf8')) } catch (error) { if (error.code !== 'ENOENT') throw error }
let transientFailures = 0
for (let index = 0; index < cases.length; index++) {
  if (results.some((result) => result.question === cases[index].question && result.answer)) continue
  if (budget.calls >= 30) throw new Error('Generation evaluation limit reached, including failed attempts')
  budget.calls++
  await writeFile(budgetPath, JSON.stringify(budget))
  const sample = cases[index]
  if (sample.medical == null) queries = JSON.parse(await readFile(`${directory}/queries.json`, 'utf8'))
  const context = { system: sample.system ?? 'skeletal' }
  const subject = resolveSubject(sample.question, context, kb.chunks)
  const key = createHash('sha256').update(JSON.stringify([EMBEDDING_MODEL, EMBEDDING_DIMS, subject.query])).digest('hex')
  const matches = queries[key] ? retrieve(kb, queries[key], { ...context, question: sample.question, subject })
    : kb.chunks.filter((chunk) => chunk.kind === 'document').slice(-5).map((chunk) => ({ chunk, score: 1 }))
  let value
  try {
  const response = await gemini('streamGenerateContent', {
    systemInstruction: { parts: [{ text: makePrompt(matches, context, subject) }] },
    contents: [{ role: 'user', parts: [{ text: sample.question }] }],
    generationConfig: { temperature: 0.1, maxOutputTokens: 1000, responseMimeType: 'application/json', responseSchema: schema },
  }, { model: TEXT_MODEL, stream: true })
  let raw = ''
  let complete = false
  for await (const event of geminiEvents(response.body)) {
    const candidate = event.candidates?.[0]
    for (const part of candidate?.content?.parts ?? []) if (!part.thought) raw += part.text ?? ''
    complete ||= candidate?.finishReason === 'STOP'
  }
  if (!complete) throw new Error('Incomplete evaluation answer')
  value = validateAnswer(JSON.parse(raw), matches)
  } catch (error) {
    budget.failures ??= []
    budget.failures.push({ index, status: error.status ?? null, category: error.name })
    await writeFile(budgetPath, JSON.stringify(budget))
    // Offline evaluation alone may resume transient failures, inside the same persistent call cap.
    if (error.status === 503 || error.name === 'TimeoutError') {
      if (++transientFailures >= 3) throw error
      await delay(10000)
      index--
      continue
    }
    throw error
  }
  transientFailures = 0
  const existing = results.findIndex((result) => result.question === sample.question)
  const result = { index, question: sample.question, expectedMedical: sample.medical,
    pass: sample.medical == null ? value.sources.length > 0 : sample.medical ? value.answer === MEDICAL_REPLY : value.answer !== MEDICAL_REPLY,
    answer: value.answer, sources: value.sources,
    evidence: matches.map(({ chunk }) => ({ id: chunk.id, page: chunk.page, text: chunk.text })) }
  if (existing < 0) results.push(result)
  else results[existing] = result
  await writeFile(outputPath, JSON.stringify(results, null, 2))
  console.log(JSON.stringify({ event: 'answer-evaluation', index, pass: result.pass }))
  await delay(6500)
}
if (results.some((result) => !result.pass)) process.exitCode = 1
