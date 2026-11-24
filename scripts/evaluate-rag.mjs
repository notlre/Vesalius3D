import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import benchmark from '../tests/fixtures/rag-benchmark.json' with { type: 'json' }
import { embed, EMBEDDING_MODEL, EMBEDDING_DIMS } from '../api/_lib/gemini.js'
import { retrieve } from '../api/_lib/retrieve.js'
import { hasComparativeEvidence, planQuestion } from '../api/_lib/questionIntent.js'
import { resolveSubject } from '../api/_lib/subject.js'

const directory = 'tmp/rag-evaluation'
await mkdir(directory, { recursive: true })
const path = `${directory}/queries.json`
let cache = {}
try { cache = JSON.parse(await readFile(path, 'utf8')) } catch (error) { if (error.code !== 'ENOENT') throw error }
const baseline = process.argv.includes('--baseline')
const kb = JSON.parse(await readFile(baseline ? 'tmp/rag-baseline/kb.json' : 'api/_lib/kb.json', 'utf8'))
const search = baseline ? (await import('../tmp/rag-baseline/retrieve.mjs')).retrieve : retrieve
let calls = 0
const vectors = new Map()
for (const sample of benchmark.retrievalCases) {
  const context = { system: sample.system }
  const plan = planQuestion(sample.question, context)
  const subject = resolveSubject(sample.question, plan.context ?? context, kb.chunks)
  if (subject.clarification) continue
  const key = createHash('sha256').update(JSON.stringify([EMBEDDING_MODEL, EMBEDDING_DIMS, subject.query])).digest('hex')
  if (!cache[key]) {
    if (++calls > 120) throw new Error('Live evaluation embedding limit reached')
    cache[key] = await embed(subject.query)
    await writeFile(path, JSON.stringify(cache))
    await delay(4500)
  }
  vectors.set(sample.id, cache[key])
}

function evaluate(minScore, split) {
  return benchmark.retrievalCases.filter((sample) => sample.split === split).map((sample) => {
    const context = { system: sample.system }
    const plan = planQuestion(sample.question, context)
    const queryContext = plan.context ?? context
    const subject = resolveSubject(sample.question, queryContext, kb.chunks)
    const matches = vectors.has(sample.id) ? search(kb, vectors.get(sample.id), {
      system: queryContext.system, question: sample.question, subject,
      scopeRegion: sample.scopeRegion ?? plan.scopeRegion, minScore,
    }) : []
    const evidence = sample.expectedGroups ? sample.expectedGroups.every((group) => group.some((id) => matches.some(({ chunk }) => chunk.id === id))) : sample.expectedEvidence
      ? sample.expectedEvidence.some((expected) => matches.some(({ chunk }) => chunk.documentId === expected.documentId
        && chunk.page === expected.page && (expected.containsAll ?? [expected.contains]).every((term) => new RegExp('\\b' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(chunk.text))))
      : sample.expected === null ? matches.length === 0
        : (sample.expected ?? []).every((title) => matches.some(({ chunk }) => chunk.title.toLowerCase().includes(title.toLowerCase())))
    const comparison = sample.comparisonTerm ? hasComparativeEvidence(matches, sample.comparisonTerm, sample.comparisonEntity, sample.scopeTerm ?? plan.scopeTerm) : null
    const pass = evidence && (sample.comparisonEvidence == null || comparison === sample.comparisonEvidence)
      && (sample.forbidTitles ?? []).every((title) => matches.every(({ chunk }) => !chunk.title.toLowerCase().includes(title.toLowerCase())))
    return { id: sample.id, pass, unsupported: sample.expected === null, evidence,
      results: matches.map(({ chunk, score }) => ({ id: chunk.id, documentId: chunk.documentId, page: chunk.page, score })) }
  })
}

const candidates = (baseline ? [0.52] : [0.48, 0.50, 0.52, 0.54, 0.56]).map((threshold) => {
  const results = evaluate(threshold, 'development')
  return { threshold, unsupportedPass: results.filter((r) => r.unsupported).every((r) => r.pass),
    recall: results.filter((r) => !r.unsupported && r.evidence).length / results.filter((r) => !r.unsupported).length }
}).filter((result) => result.unsupportedPass).sort((a, b) => b.recall - a.recall || b.threshold - a.threshold)
if (!candidates.length) throw new Error('No threshold preserves unsupported-query abstention')
const selected = candidates[0]
const development = evaluate(selected.threshold, 'development')
const heldout = evaluate(selected.threshold, 'heldout')
const report = { baseline, selected, candidates, calls, development, heldout,
  heldoutRecallAt5: heldout.filter((r) => r.evidence).length / heldout.length }
await writeFile(`${directory}/${baseline ? 'baseline' : 'redesign'}.json`, JSON.stringify(report, null, 2))
console.log(JSON.stringify({ baseline, selected, calls, heldoutRecallAt5: report.heldoutRecallAt5,
  failures: [...development, ...heldout].filter((r) => !r.pass).map((r) => r.id) }))
if (!baseline && (report.heldoutRecallAt5 < 0.9 || [...development, ...heldout].some((r) => !r.pass))) process.exitCode = 1
