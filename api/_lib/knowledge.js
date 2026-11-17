import { readFile } from 'node:fs/promises'
import { buildChunks, fingerprint } from './catalog.js'
import { EMBEDDING_MODEL, EMBEDDING_DIMS, normalize, ServiceError } from './gemini.js'

export function validateKnowledge(kb, chunks = buildChunks()) {
  if (kb.model !== EMBEDDING_MODEL || kb.dims !== EMBEDDING_DIMS
    || kb.hash !== fingerprint(chunks) || fingerprint(kb.chunks) !== kb.hash
    || kb.vectors?.length !== chunks.length) throw new Error('Outdated knowledge base')
  kb.vectors = kb.vectors.map((vector) => {
    if (vector?.length !== EMBEDDING_DIMS) throw new Error('Incomplete knowledge base')
    return normalize(vector)
  })
  return kb
}

export function createKnowledgeLoader(read = () => readFile(new URL('./kb.json', import.meta.url), 'utf8')) {
  let pending
  return () => {
    pending ??= read().then((text) => validateKnowledge(JSON.parse(text))).catch(() => {
      pending = undefined
      throw new ServiceError('The anatomy knowledge base is being prepared. Please try again later.')
    })
    return pending
  }
}
