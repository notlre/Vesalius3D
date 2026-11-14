import { readFile, writeFile, rename, mkdir } from 'node:fs/promises'
import { parseEnv } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'
import { buildChunks, fingerprint } from '../api/_lib/catalog.js'
import { gemini, normalize, EMBEDDING_MODEL, EMBEDDING_DIMS } from '../api/_lib/gemini.js'

try {
  const local = parseEnv(await readFile('.env.local', 'utf8'))
  for (const [key, value] of Object.entries(local)) process.env[key] ??= value
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}

const chunks = buildChunks()
if (process.argv.includes('--dry')) {
  console.log(JSON.stringify({ chunks: chunks.length, sample: chunks.slice(0, 3) }, null, 2))
} else {
  await mkdir('api/_lib', { recursive: true })
  const path = 'api/_lib/kb.json'
  let previous = { chunks: [], vectors: [] }
  try { previous = JSON.parse(await readFile(path, 'utf8')) } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const cache = new Map()
  if (previous.model === EMBEDDING_MODEL && previous.dims === EMBEDDING_DIMS) {
    previous.chunks.forEach((chunk, i) => cache.set(fingerprint(chunk.text), previous.vectors[i]))
  }
  const vectors = chunks.map((chunk) => cache.get(fingerprint(chunk.text)) ?? null)
  const pending = chunks.map((_, i) => i).filter((i) => !vectors[i])
  const save = async () => {
    const kb = { model: EMBEDDING_MODEL, dims: EMBEDDING_DIMS, hash: fingerprint(chunks), chunks, vectors }
    await writeFile(path + '.tmp', JSON.stringify(kb) + '\n')
    await rename(path + '.tmp', path)
  }
  for (let offset = 0; offset < pending.length; offset += 40) {
    const batch = pending.slice(offset, offset + 40)
    let response
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        response = await gemini('batchEmbedContents', {
          requests: batch.map((i) => ({
            model: `models/${EMBEDDING_MODEL}`,
            content: { parts: [{ text: chunks[i].text }] },
            taskType: 'RETRIEVAL_DOCUMENT', outputDimensionality: EMBEDDING_DIMS,
          })),
        }, { model: EMBEDDING_MODEL })
        break
      } catch (error) {
        if (error.status !== 429 || attempt === 3) throw error
        await delay(15000 * (attempt + 1))
      }
    }
    const data = await response.json()
    if (data.embeddings?.length !== batch.length) throw new Error('Incomplete embedding batch')
    batch.forEach((i, j) => {
      if (data.embeddings[j].values.length !== EMBEDDING_DIMS) throw new Error('Embedding dimension mismatch')
      vectors[i] = normalize(data.embeddings[j].values).map((value) => Number(value.toFixed(6)))
    })
    await save()
    console.log(`Embedded ${Math.min(offset + 40, pending.length)} of ${pending.length} changed chunks`)
    if (offset + 40 < pending.length) await delay(2000)
  }
  await save()
  console.log(`Knowledge base ready: ${chunks.length} chunks, ${EMBEDDING_DIMS} dimensions.`)
}
