import { readFile, writeFile, rename, mkdir } from 'node:fs/promises'
import { parseEnv } from 'node:util'
import { dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { buildChunks, fingerprint } from '../api/_lib/catalog.js'
import { gemini, normalize, EMBEDDING_MODEL, EMBEDDING_DIMS } from '../api/_lib/gemini.js'
import { validateKnowledge } from '../api/_lib/knowledge.js'

try {
  const local = parseEnv(await readFile('.env.local', 'utf8'))
  for (const [key, value] of Object.entries(local)) process.env[key] ??= value
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}

async function embedBatch(texts) {
  const response = await gemini('batchEmbedContents', {
    requests: texts.map((text) => ({
      model: `models/${EMBEDDING_MODEL}`, content: { parts: [{ text }] },
      taskType: 'RETRIEVAL_DOCUMENT', outputDimensionality: EMBEDDING_DIMS,
    })),
  }, { model: EMBEDDING_MODEL })
  return (await response.json()).embeddings
}

export async function buildKnowledge({ chunks = buildChunks(), path = 'api/_lib/kb.json', embed = embedBatch, pause = delay } = {}) {
  await mkdir(dirname(path), { recursive: true })
  const checkpoint = path + '.checkpoint'
  let previous = { chunks: [], vectors: [] }
  try { previous = JSON.parse(await readFile(path, 'utf8')) } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const cache = new Map()
  let progress = { chunks: [], vectors: [] }
  try { progress = JSON.parse(await readFile(checkpoint, 'utf8')) } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  for (const saved of [previous, progress]) {
    if (saved.model !== EMBEDDING_MODEL || saved.dims !== EMBEDDING_DIMS) continue
    saved.chunks.forEach((chunk, i) => {
      const vector = saved.vectors[i]
      if (vector?.length === EMBEDDING_DIMS && vector.every(Number.isFinite) && Math.hypot(...vector) > 0) cache.set(fingerprint(chunk.text), vector)
    })
  }
  const vectors = chunks.map((chunk) => cache.get(fingerprint(chunk.text)) ?? null)
  const pending = chunks.map((_, i) => i).filter((i) => !vectors[i])
  const save = async (destination, complete = false) => {
    const kb = { model: EMBEDDING_MODEL, dims: EMBEDDING_DIMS, hash: fingerprint(chunks), chunks, vectors }
    if (complete) {
      validateKnowledge(kb, chunks)
      kb.vectors = kb.vectors.map((vector) => vector.map((value) => Number(value.toFixed(6))))
    }
    await writeFile(destination + '.tmp', JSON.stringify(kb) + '\n')
    await rename(destination + '.tmp', destination)
  }
  for (let offset = 0; offset < pending.length; offset += 40) {
    const batch = pending.slice(offset, offset + 40)
    let response
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        response = await embed(batch.map((i) => chunks[i].text))
        break
      } catch (error) {
        if (error.status !== 429 || attempt === 3) throw error
        await pause(15000 * (attempt + 1))
      }
    }
    if (response?.length !== batch.length) throw new Error('Incomplete embedding batch')
    batch.forEach((i, j) => {
      if (response[j].values.length !== EMBEDDING_DIMS) throw new Error('Embedding dimension mismatch')
      vectors[i] = normalize(response[j].values).map((value) => Number(value.toFixed(6)))
    })
    await save(checkpoint)
    console.log(`Embedded ${Math.min(offset + 40, pending.length)} of ${pending.length} changed chunks`)
    if (offset + 40 < pending.length) await pause(2000)
  }
  await save(path, true)
  console.log(`Knowledge base ready: ${chunks.length} chunks, ${EMBEDDING_DIMS} dimensions.`)
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (process.argv.includes('--dry')) {
    const chunks = buildChunks()
    console.log(JSON.stringify({ chunks: chunks.length, sample: chunks.slice(0, 3) }, null, 2))
  } else await buildKnowledge()
}
