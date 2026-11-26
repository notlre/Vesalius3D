import { normalize } from './gemini.js'
import { canonicalizeAnatomyTerms } from './anatomyTerms.js'
import { createKnowledgeLoader } from './knowledge.js'

export const MIN_SCORE = 0.56
// Inferred names need stronger evidence than supplemental excerpts (e.g. anatomical vs solar radius).
export const NAMED_MIN_SCORE = 0.60
export const loadKnowledge = createKnowledgeLoader()
const ordinal = (chunk) => chunk.title.match(/ #\d+$/)?.[0] ?? ''
const keyFor = (chunk) => chunk.kind === 'document' ? chunk.id : chunk.kind === 'part'
  ? `${chunk.system}:${chunk.structure}:${ordinal(chunk)}` : chunk.id
const lexicalIndexes = new WeakMap()
const stopWords = new Set('a an and are as at be by for from has have how i in is it of on or the this to what when where which who with'.split(' '))

const words = (text) => canonicalizeAnatomyTerms(text.toLowerCase()).match(/[a-z0-9]+/g)?.filter((word) => word.length > 1 && !stopWords.has(word)) ?? []

function lexicalIndex(chunks) {
  if (lexicalIndexes.has(chunks)) return lexicalIndexes.get(chunks)
  const documents = chunks.map((chunk) => {
    const counts = new Map()
    for (const word of words(chunk.embeddingText ?? `${chunk.title} ${chunk.section ?? ''} ${chunk.structure ?? ''} ${chunk.text}`)) {
      counts.set(word, (counts.get(word) ?? 0) + 1)
    }
    return { counts, length: [...counts.values()].reduce((sum, count) => sum + count, 0) }
  })
  const documentFrequency = new Map()
  for (const { counts } of documents) {
    for (const word of counts.keys()) documentFrequency.set(word, (documentFrequency.get(word) ?? 0) + 1)
  }
  const index = {
    documents, documentFrequency,
    averageLength: documents.reduce((sum, document) => sum + document.length, 0) / Math.max(1, documents.length),
  }
  lexicalIndexes.set(chunks, index)
  return index
}

function lexicalRanks(chunks, query) {
  const queryWords = [...new Set(words(query))]
  if (!queryWords.length) return new Map()
  const { documents, documentFrequency, averageLength } = lexicalIndex(chunks)
  const scores = documents.map(({ counts, length }) => {
    let score = 0
    for (const word of queryWords) {
      const frequency = counts.get(word) ?? 0
      if (!frequency) continue
      const frequencyAcrossDocs = documentFrequency.get(word) ?? 0
      const idf = Math.log(1 + (documents.length - frequencyAcrossDocs + 0.5) / (frequencyAcrossDocs + 0.5))
      const denominator = frequency + 1.2 * (0.25 + 0.75 * length / Math.max(1, averageLength))
      score += idf * frequency * 2.2 / denominator
    }
    return score
  })
  return new Map(scores.map((score, index) => ({ score, index }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ index }, rank) => [index, rank]))
}

function belongsToScope(chunk, scopeRegion, system) {
  if (!scopeRegion) return true
  if (system !== 'both' && chunk.system !== system && chunk.system !== 'both') return false
  if (chunk.kind !== 'document') return chunk.region === scopeRegion
  return (chunk.regions ?? []).includes(scopeRegion)
}

export function retrieve(kb, vector, { system, question = '', side: contextSide, subject, scopeRegion, k = 5, minScore = MIN_SCORE } = {}) {
  if (vector.length !== kb.dims) throw new Error('Query dimension mismatch')
  const query = normalize(vector)
  const side = question.toLowerCase().match(/\b(left|right)\b/g)?.at(-1) ?? contextSide ?? 'right'
  const scopedQuery = canonicalizeAnatomyTerms(subject?.query ?? question)
  const sparseRanks = lexicalRanks(kb.chunks, scopedQuery)
  const dense = kb.chunks.map((chunk, index) => {
    const score = kb.vectors[index].reduce((sum, value, dimension) => sum + value * query[dimension], 0)
    return { chunk, score, index, denseRankScore: score + (chunk.system === system || chunk.system === 'both' ? 0.015 : 0) }
  })
  const denseRanks = new Map([...dense].sort((a, b) => b.denseRankScore - a.denseRankScore).map(({ index }, rank) => [index, rank]))
  const ranked = dense.map((match) => {
    const denseRank = denseRanks.get(match.index)
    const lexicalRank = sparseRanks.get(match.index)
    const fusedRank = 0.7 / (60 + denseRank) + (lexicalRank == null ? 0 : 0.3 / (60 + lexicalRank))
    return { ...match, rank: fusedRank }
  }).sort((a, b) => b.rank - a.rank)

  const targets = subject?.targets ?? []
  if (targets.some((target) => !belongsToScope(target, scopeRegion, system))) return []
  const pinned = targets.map((target) => ranked.find(({ chunk }) => chunk.id === target.id))
    .filter((match) => match && belongsToScope(match.chunk, scopeRegion, system))
  if (pinned.some(({ chunk, score }) => score < NAMED_MIN_SCORE && !subject?.referenceIds?.includes(chunk.id))) return []
  if (targets.length && pinned.length !== targets.length) return []
  const results = pinned.map(({ chunk, score }) => ({ chunk, score, pinned: true }))
  const seen = new Set(pinned.map(({ chunk }) => keyFor(chunk)))
  const documents = new Map()
  for (const match of ranked) {
    if (results.length >= Math.max(k, pinned.length)) break
    if (!belongsToScope(match.chunk, scopeRegion, system)) continue
    if (targets.length && match.chunk.kind !== 'document' && !targets.some((target) => match.chunk.system === target.system && match.chunk.region === target.region)
      && !(system === 'both' && targets.some((target) => match.chunk.region === target.region))) continue
    if (!match.pinned && denseRanks.get(match.index) >= 20 && (sparseRanks.get(match.index) ?? Infinity) >= 20) continue
    const effectiveMin = (sparseRanks.get(match.index) ?? Infinity) < 3 ? Math.min(minScore, 0.48) : minScore
    if (match.score < effectiveMin) continue
    if (match.chunk.kind === 'document' && (documents.get(match.chunk.documentId) ?? 0) >= 2) continue
    const key = keyFor(match.chunk)
    if (seen.has(key)) continue
    seen.add(key)
    const counterpart = match.chunk.kind === 'part' && ['left', 'right'].includes(match.chunk.side) && match.chunk.side !== side
      ? kb.chunks.find((chunk) => chunk.system === match.chunk.system && chunk.structure === match.chunk.structure
        && chunk.side === side && ordinal(chunk) === ordinal(match.chunk)) : null
    results.push({ chunk: counterpart && belongsToScope(counterpart, scopeRegion, system) ? counterpart : match.chunk, score: match.score })
    if (match.chunk.kind === 'document') documents.set(match.chunk.documentId, (documents.get(match.chunk.documentId) ?? 0) + 1)
  }
  return assembleEvidence(kb, results)
}

export function assembleEvidence(kb, matches, budget = 12000) {
  const selected = []
  const parents = new Set()
  let bytes = 0
  for (const match of matches) {
    const size = Buffer.byteLength(match.chunk.text, 'utf8')
    if (bytes + size > budget) continue
    selected.push({ ...match, chunk: { ...match.chunk } })
    bytes += size
  }
  for (const match of selected) {
    const parent = kb.parents?.find(({ id }) => id === match.chunk.parentId)
    if (!parent || parent.page !== match.chunk.page || parent.documentId !== match.chunk.documentId
      || parents.has(parent.id)) continue
    const siblings = selected.filter(({ chunk }) => chunk.parentId === parent.id)
    // Expand only when a complete reviewed parent fits; never cut evidence mid-sentence.
    const oldSize = siblings.reduce((sum, { chunk }) => sum + Buffer.byteLength(chunk.text, 'utf8'), 0)
    const newSize = Buffer.byteLength(parent.text, 'utf8')
    if (bytes - oldSize + newSize > budget) continue
    match.chunk.text = parent.text
    match.chunk.start = 0
    match.chunk.end = parent.text.length
    for (const sibling of siblings) if (sibling !== match) selected.splice(selected.indexOf(sibling), 1)
    bytes += newSize - oldSize
    parents.add(parent.id)
  }
  return selected
}
