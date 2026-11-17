import { normalize } from './gemini.js'
import { createKnowledgeLoader } from './knowledge.js'

export const MIN_SCORE = 0.52
// Inferred names need stronger evidence than supplemental excerpts (e.g. anatomical vs solar radius).
export const NAMED_MIN_SCORE = 0.60
export const loadKnowledge = createKnowledgeLoader()
const ordinal = (chunk) => chunk.title.match(/ #\d+$/)?.[0] ?? ''
const keyFor = (chunk) => chunk.kind === 'document' ? `${chunk.documentId}:${chunk.page}` : chunk.kind === 'part'
  ? `${chunk.system}:${chunk.structure}:${ordinal(chunk)}` : chunk.id

export function retrieve(kb, vector, { system, question = '', side: contextSide, subject, k = 5 } = {}) {
  if (vector.length !== kb.dims) throw new Error('Query dimension mismatch')
  const query = normalize(vector)
  const side = question.toLowerCase().match(/\b(left|right)\b/g)?.at(-1) ?? contextSide ?? 'right'
  const ranked = kb.chunks.map((chunk, i) => {
    const score = kb.vectors[i].reduce((sum, value, j) => sum + value * query[j], 0)
    return { chunk, score, rank: score + (chunk.system === system || chunk.system === 'both' ? 0.015 : 0) }
  }).sort((a, b) => b.rank - a.rank)
  const targets = subject?.targets ?? []
  const pinned = targets.map((target) => ranked.find(({ chunk }) => chunk.id === target.id)).filter(Boolean)
  // Names can have non-anatomical meanings; only viewer selections bypass relevance.
  if (pinned.length && subject.origin !== 'selection' && pinned.some(({ score }) => score < NAMED_MIN_SCORE)) return []
  const results = pinned.map(({ chunk, score }) => ({ chunk, score, pinned: true }))
  const seen = new Set(pinned.map(({ chunk }) => keyFor(chunk)))
  const documents = new Map()
  for (const match of ranked) {
    if (results.length >= Math.max(k, pinned.length)) break
    if (targets.length && match.chunk.kind !== 'document' && !targets.some((target) => match.chunk.system === target.system && match.chunk.region === target.region)) continue
    if (match.score < MIN_SCORE) continue
    if (match.chunk.kind === 'document' && (documents.get(match.chunk.documentId) ?? 0) >= 2) continue
    const key = keyFor(match.chunk)
    if (seen.has(key)) continue
    seen.add(key)
    const counterpart = match.chunk.kind === 'part' && ['left', 'right'].includes(match.chunk.side) && match.chunk.side !== side
      ? kb.chunks.find((chunk) => chunk.system === match.chunk.system && chunk.structure === match.chunk.structure
        && chunk.side === side && ordinal(chunk) === ordinal(match.chunk)) : null
    results.push({ chunk: counterpart ?? match.chunk, score: match.score })
    if (match.chunk.kind === 'document') documents.set(match.chunk.documentId, (documents.get(match.chunk.documentId) ?? 0) + 1)
  }
  return results
}
