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

export async function buildKnowledge({ chunks = buildChunks(), path = 'api/_lib/kb.json', embed = embedBatch, pause = delay, parents = null, seedPath = path } = {}) {
  await mkdir(dirname(path), { recursive: true })
  const checkpoint = path + '.checkpoint'
  let previous = { chunks: [], vectors: [] }
  try { previous = JSON.parse(await readFile(seedPath, 'utf8')) } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  parents ??= previous.parents ?? []
  const cacheKey = (chunk, version) => fingerprint([chunk.embeddingText ?? chunk.text, EMBEDDING_MODEL, EMBEDDING_DIMS, chunk.kind === 'document' ? version : 1])
  const cache = new Map()
  let progress = { chunks: [], vectors: [] }
  try { progress = JSON.parse(await readFile(checkpoint, 'utf8')) } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  for (const saved of [previous, progress]) {
    if (saved.model !== EMBEDDING_MODEL || saved.dims !== EMBEDDING_DIMS) continue
    saved.chunks.forEach((chunk, i) => {
      const vector = saved.vectors[i]
      if (vector?.length === EMBEDDING_DIMS && vector.every(Number.isFinite) && Math.hypot(...vector) > 0) cache.set(cacheKey(chunk, saved.preprocessingVersion ?? 1), vector)
    })
  }
  const vectors = chunks.map((chunk) => cache.get(cacheKey(chunk, 2)) ?? null)
  const pending = chunks.map((_, i) => i).filter((i) => !vectors[i])

  const save = async (destination, complete = false) => {
    const kb = { version: 2, preprocessingVersion: 2, parents, parentHash: fingerprint(parents), model: EMBEDDING_MODEL, dims: EMBEDDING_DIMS, hash: fingerprint(chunks), chunks, vectors }
    if (complete) {
      validateKnowledge(kb, chunks)
      kb.vectors = kb.vectors.map((vector) => vector.map((value) => Number(value.toFixed(6))))
    }
    await writeFile(destination + '.tmp', JSON.stringify(kb) + '\n')
    await rename(destination + '.tmp', destination)
  }
  let reservations = []
  let clock = Date.now()
  for (let offset = 0; offset < Math.min(400, pending.length); offset += 4) {
    const batch = pending.slice(offset, offset + 4)
    const texts = batch.map((i) => chunks[i].embeddingText ?? chunks[i].text)
    const cost = Buffer.byteLength(JSON.stringify({ requests: texts.map((text) => ({
      model: `models/${EMBEDDING_MODEL}`, content: { parts: [{ text }] },
      taskType: 'RETRIEVAL_DOCUMENT', outputDimensionality: EMBEDDING_DIMS,
    })) })) + 1024 * texts.length
    clock = Math.max(clock, Date.now())
    reservations = reservations.filter(({ time }) => time > clock - 60000)
    while (reservations.reduce((sum, item) => sum + item.cost, 0) + cost > 24000
      || reservations.reduce((sum, item) => sum + item.count, 0) + texts.length > 60) {
      const wait = Math.max(1, reservations[0].time + 60001 - clock)
      await pause(wait)
      clock += wait
      reservations = reservations.filter(({ time }) => time > clock - 60000)
    }
    const response = await embed(texts)
    reservations.push({ time: Math.max(clock, Date.now()), cost, count: texts.length })
    if (response?.length !== batch.length) throw new Error('Incomplete embedding batch')
    batch.forEach((i, j) => {
      if (response[j].values.length !== EMBEDDING_DIMS) throw new Error('Embedding dimension mismatch')
      vectors[i] = normalize(response[j].values).map((value) => Number(value.toFixed(6)))
    })
    await save(checkpoint)
    console.log(`Embedded ${Math.min(offset + 4, pending.length)} of ${pending.length} changed chunks`)
  }
  if (pending.length > 400) throw new Error('400 inputs embedded; checkpoint saved. Resume this build later.')
  await save(path, true)
  console.log(`Knowledge base ready: ${chunks.length} chunks, ${EMBEDDING_DIMS} dimensions.`)
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (process.argv.includes('--dry')) {
    const chunks = buildChunks()
    console.log(JSON.stringify({ chunks: chunks.length, sample: chunks.slice(0, 3) }, null, 2))
  } else await buildKnowledge()
}
