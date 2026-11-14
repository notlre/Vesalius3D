import { loadEnvFile } from 'node:process'

// Vite loads .env.local for its process; local Vercel function workers need it too.
if (!process.env.VERCEL || process.env.VERCEL_ENV === 'development') {
  try { loadEnvFile(new URL('../../.env.local', import.meta.url)) } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

export const EMBEDDING_MODEL = 'gemini-embedding-001'
export const EMBEDDING_DIMS = 768
export const TEXT_MODEL = 'gemini-3.1-flash-lite'

export class ServiceError extends Error {
  constructor(message, status = 503) {
    super(message)
    this.status = status
  }
}

export async function gemini(method, body, { model, signal, stream = false } = {}) {
  if (!process.env.GEMINI_API_KEY) throw new ServiceError('Chat is not configured yet.')
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:${method}${stream ? '?alt=sse' : ''}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify(body),
      signal: AbortSignal.any([signal ?? new AbortController().signal, AbortSignal.timeout(45000)]),
    },
  )
  if (!response.ok) {
    // Provider response bodies can echo request data. Keep them out of logs and client errors.
    throw new ServiceError(
      response.status === 429 ? 'The AI service has reached its quota. Please try again later.' : 'The AI service is unavailable. Please try again later.',
      response.status === 429 ? 429 : 503,
    )
  }
  return response
}

export function normalize(vector) {
  if (!Array.isArray(vector) || !vector.length || !vector.every(Number.isFinite)) {
    throw new Error('Invalid embedding')
  }
  const length = Math.hypot(...vector)
  if (!length) throw new Error('Empty embedding')
  return vector.map((value) => value / length)
}

export async function embed(text, signal) {
  const response = await gemini('embedContent', {
    content: { parts: [{ text }] }, taskType: 'RETRIEVAL_QUERY', outputDimensionality: EMBEDDING_DIMS,
  }, { model: EMBEDDING_MODEL, signal })
  const data = await response.json()
  if (data.embedding?.values?.length !== EMBEDDING_DIMS) throw new Error('Embedding dimension mismatch')
  return normalize(data.embedding.values)
}
