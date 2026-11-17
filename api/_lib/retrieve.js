import { readFile } from 'node:fs/promises'
import { buildChunks, fingerprint } from './catalog.js'
import { EMBEDDING_MODEL, EMBEDDING_DIMS, normalize, ServiceError } from './gemini.js'

export const MIN_SCORE = 0.52
let knowledge

export async function loadKnowledge() {
  if (!knowledge) {
    knowledge = readFile(new URL('./kb.json', import.meta.url), 'utf8').then((text) => {
      const kb = JSON.parse(text)
      if (kb.model !== EMBEDDING_MODEL || kb.dims !== EMBEDDING_DIMS
        || kb.hash !== fingerprint(buildChunks()) || kb.vectors.length !== kb.chunks.length) {
        throw new Error('Outdated knowledge base')
      }
      kb.vectors = kb.vectors.map((vector) => {
        if (vector?.length !== EMBEDDING_DIMS) throw new Error('Incomplete knowledge base')
        return normalize(vector)
      })
      return kb
    }).catch(() => { throw new ServiceError('The anatomy knowledge base is being prepared. Please try again later.') })
  }
  return knowledge
}

export function retrieve(kb, vector, { system, question = '', side: contextSide, anchor, k = 5 } = {}) {
  if (vector.length !== kb.dims) throw new Error('Query dimension mismatch')
  const query = normalize(vector)
  const side = question.toLowerCase().match(/\b(left|right)\b/g)?.at(-1) ?? contextSide ?? 'right'
  const ranked = kb.chunks.map((chunk, i) => {
    const score = kb.vectors[i].reduce((sum, value, j) => sum + value * query[j], 0)
    return { chunk, score, rank: score + (chunk.system === system || chunk.system === 'both' ? 0.015 : 0) }
  }).sort((a, b) => b.rank - a.rank)
  if (anchor) {
    const index = ranked.findIndex(({ chunk }) => chunk.id === anchor.id)
    if (index >= 0) ranked.unshift({ ...ranked.splice(index, 1)[0], score: 1 })
  }
  const seen = new Set()
  const documents = new Map()
  const results = []
  for (const match of ranked) {
    if (anchor && match.chunk.kind !== 'document' && (match.chunk.system !== anchor.system || match.chunk.region !== anchor.region)) continue
    if (anchor && match.chunk.kind === 'document' && ![anchor.system, 'both'].includes(match.chunk.system) && !/\b(muscular|muscles|skeletal)\b/i.test(question)) continue
    if (match.score < MIN_SCORE) continue
    if (match.chunk.kind === 'document' && (documents.get(match.chunk.documentId) ?? 0) >= 2) continue
    const ordinal = match.chunk.title.match(/ #\d+$/)?.[0] ?? ''
    const key = match.chunk.kind === 'document' ? `${match.chunk.documentId}:${match.chunk.page}` : match.chunk.kind === 'part'
      ? `${match.chunk.system}:${match.chunk.structure}:${ordinal}` : match.chunk.id
    if (seen.has(key)) continue
    seen.add(key)
    const counterpart = match.chunk.kind === 'part' && ['left', 'right'].includes(match.chunk.side) && match.chunk.side !== side
      ? kb.chunks.find((chunk) => chunk.system === match.chunk.system
        && chunk.structure === match.chunk.structure && chunk.side === side
        && (chunk.title.match(/ #\d+$/)?.[0] ?? '') === ordinal)
      : null
    results.push({ chunk: counterpart ?? match.chunk, score: match.score })
    if (match.chunk.kind === 'document') documents.set(match.chunk.documentId, (documents.get(match.chunk.documentId) ?? 0) + 1)
    if (results.length === k) break
  }
  return results
}
