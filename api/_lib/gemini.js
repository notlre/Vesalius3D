import { randomUUID } from 'node:crypto'
import { loadEnvFile } from 'node:process'
import { reserveProvider } from './providerBudget.js'

// Vite loads .env.local for its process; local Vercel function workers need it too.
if (!process.env.VERCEL || process.env.VERCEL_ENV === 'development') {
  try { loadEnvFile(new URL('../../.env.local', import.meta.url)) } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

export const EMBEDDING_MODEL = 'gemini-embedding-001'
export const EMBEDDING_DIMS = 768
export const TEXT_MODEL = 'gemini-3.1-flash-lite'
export const FALLBACK_TEXT_MODEL = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite'

const knownCategories = new Set([
  'service', 'configuration', 'input', 'request_quota', 'provider_quota', 'provider_budget',
  'provider_http', 'provider_input', 'provider_auth', 'provider_permission', 'provider_network',
  'provider_timeout', 'invalid_output', 'stream_interrupted', 'cancelled',
])
const knownStages = new Set(['embedding', 'generation', 'unknown'])
const providerStatuses = new Set([
  'ABORTED', 'ALREADY_EXISTS', 'CANCELLED', 'DEADLINE_EXCEEDED', 'FAILED_PRECONDITION',
  'INTERNAL', 'INVALID_ARGUMENT', 'NOT_FOUND', 'PERMISSION_DENIED', 'RESOURCE_EXHAUSTED',
  'UNAUTHENTICATED', 'UNAVAILABLE', 'UNKNOWN',
])
const statusValue = (value) => {
  const status = typeof value === 'number' ? value : typeof value === 'string' && /^\d{3}$/.test(value) ? Number(value) : NaN
  return Number.isInteger(status) && status >= 100 && status <= 599 ? status : null
}

export function createProviderRequestId() {
  return randomUUID()
}

export function normalizeProviderRequestId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/.test(value)
    ? value : createProviderRequestId()
}

function normalizeAttempt(value) {
  return Number.isInteger(value) && value > 0 && value <= 100 ? value : 1
}

function normalizeStage(value, method = '') {
  if (knownStages.has(value) && value !== 'unknown') return value
  if (/embed/i.test(method)) return 'embedding'
  if (/generatecontent/i.test(method)) return 'generation'
  return 'unknown'
}

function normalizeRetryAfter(value, now = Date.now()) {
  if (typeof value !== 'string') return null
  const header = value.trim()
  let delay
  if (/^\d{1,9}$/.test(header)) delay = Number(header) * 1000
  else if (/^[A-Za-z]{3}, \d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(header)) {
    const date = Date.parse(header)
    if (Number.isFinite(date)) delay = date - now
  }
  if (!Number.isFinite(delay) || delay < 0) return null
  return Math.min(Math.floor(delay), 55001)
}

export class ServiceError extends Error {
  constructor(message, status = 503, details = {}) {
    super(message)
    this.name = 'ServiceError'
    this.status = statusValue(status) ?? 503
    this.category = knownCategories.has(details.category) ? details.category
      : this.status === 400 || this.status === 413 ? 'input'
        : this.status === 429 ? 'request_quota' : 'service'
    this.upstreamStatus = statusValue(details.upstreamStatus)
    this.retryable = details.retryable === true
    this.stage = normalizeStage(details.stage)
    this.requestId = normalizeProviderRequestId(details.requestId)
    this.attempt = normalizeAttempt(details.attempt)
    this.retryAfterMs = Number.isInteger(details.retryAfterMs) && details.retryAfterMs >= 0 && details.retryAfterMs <= 86400000
      ? details.retryAfterMs : null
    this.providerCode = statusValue(details.providerCode)
    this.providerStatus = providerStatuses.has(details.providerStatus) ? details.providerStatus : null
  }
}

function safeLabel(value, fallback) {
  return typeof value === 'string' && /^[A-Za-z0-9_.-]{1,100}$/.test(value) ? value : fallback
}

function logAttempt({ requestId, stage, model, method, attempt, inputBytes, reservationDurationMs = null, headersDurationMs = null, providerDurationMs = null, status, publicStatus, category, providerCode, providerStatus }) {
  console.info(JSON.stringify({
    event: 'provider:request', requestId, stage, model, method, attempt, inputBytes,
    reservationDurationMs, headersDurationMs, providerDurationMs,
    status, upstreamStatus: status, publicStatus, category,
    ...(providerCode ? { providerCode } : {}), ...(providerStatus ? { providerStatus } : {}),
  }))
}

async function providerErrorFields(response) {
  const reader = response.clone().body?.getReader()
  if (!reader) return {}
  const chunks = []
  let bytes = 0
  let truncated = false
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (bytes + value.byteLength > 2048) { truncated = true; break }
      bytes += value.byteLength
      chunks.push(value)
    }
  } catch { /* Ignore unreadable provider error details. */ }
  finally {
    await Promise.allSettled([reader.cancel(), response.body?.cancel()])
    reader.releaseLock()
  }
  if (truncated) return {}
  try {
    const details = JSON.parse(Buffer.concat(chunks).toString('utf8'))?.error
    return {
      providerCode: Number.isInteger(details?.code) ? statusValue(details.code) : null,
      providerStatus: providerStatuses.has(details?.status) ? details.status : null,
    }
  } catch { return {} }
}

function cancelledError(requestId, stage, attempt) {
  return new ServiceError('The request was cancelled.', 503, {
    category: 'cancelled', stage, requestId, attempt,
  })
}

function abortError(signal, requestId, stage, attempt) {
  if (signal?.reason?.name === 'TimeoutError') {
    return new ServiceError('The AI service timed out. Please try again.', 503, {
      category: 'provider_timeout', stage, requestId, attempt, retryable: stage === 'generation',
    })
  }
  return cancelledError(requestId, stage, attempt)
}

export async function gemini(method, body, {
  model, signal, stream = false, stage: requestedStage, requestId: rawRequestId, attempt: rawAttempt = 1,
} = {}) {
  const requestId = normalizeProviderRequestId(rawRequestId)
  const stage = normalizeStage(requestedStage, method)
  const attempt = normalizeAttempt(rawAttempt)
  let serializedBody
  try { serializedBody = JSON.stringify(body) } catch {
    throw new ServiceError('The provider request is invalid.', 400, { category: 'input', stage, requestId, attempt })
  }
  if (typeof serializedBody !== 'string') {
    throw new ServiceError('The provider request is invalid.', 400, { category: 'input', stage, requestId, attempt })
  }
  const inputBytes = Buffer.byteLength(serializedBody, 'utf8')
  const isGeneration = typeof method === 'string' && /generatecontent/i.test(method)
  const safeModel = safeLabel(model, 'unknown')
  const safeMethod = safeLabel(method, 'unknown')
  if (!process.env.GEMINI_API_KEY) {
    logAttempt({ requestId, stage, model: safeModel, method: safeMethod, attempt, inputBytes, status: null, publicStatus: 503, category: 'configuration' })
    throw new ServiceError('Chat is not configured yet.', 503, { category: 'configuration', stage, requestId, attempt })
  }
  if (isGeneration && inputBytes > 18000) {
    logAttempt({ requestId, stage, model: safeModel, method: safeMethod, attempt, inputBytes, status: null, publicStatus: 400, category: 'input' })
    throw new ServiceError('Please narrow your question; the evidence exceeds the input budget.', 400, {
      category: 'input', stage, requestId, attempt,
    })
  }
  if (signal?.aborted) throw abortError(signal, requestId, stage, attempt)

  const reservationStarted = Date.now()
  let allowed
  try {
    allowed = await reserveProvider(model, body, signal, { requestId, attempt })
  } catch {
    if (signal?.aborted) throw abortError(signal, requestId, stage, attempt)
    logAttempt({ requestId, stage, model: safeModel, method: safeMethod, attempt, inputBytes, reservationDurationMs: Date.now() - reservationStarted, status: null, publicStatus: 503, category: 'provider_budget' })
    throw new ServiceError('The AI service is temporarily unavailable. Please try again later.', 503, {
      category: 'provider_budget', stage, requestId, attempt,
    })
  }
  if (!allowed) {
    logAttempt({ requestId, stage, model: safeModel, method: safeMethod, attempt, inputBytes, reservationDurationMs: Date.now() - reservationStarted, status: null, publicStatus: 429, category: 'provider_quota' })
    throw new ServiceError('The AI service has reached its quota. Please try again later.', 429, {
      category: 'provider_quota', stage, requestId, attempt,
    })
  }
  if (signal?.aborted) throw abortError(signal, requestId, stage, attempt)

  const timeoutSignal = AbortSignal.timeout(45000)
  const providerSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal
  const reservationDurationMs = Date.now() - reservationStarted
  const providerStarted = Date.now()
  let response
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:${method}${stream ? '?alt=sse' : ''}`,
      {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
        body: serializedBody, signal: providerSignal,
      },
    )
  } catch (error) {
    const name = typeof error?.name === 'string' ? error.name : ''
    const timedOut = signal?.reason?.name === 'TimeoutError' || timeoutSignal.aborted || name === 'TimeoutError'
    const category = timedOut ? 'provider_timeout' : signal?.aborted ? 'cancelled' : 'provider_network'
    logAttempt({
      requestId, stage, model: safeModel, method: safeMethod,
      attempt, inputBytes, reservationDurationMs, providerDurationMs: Date.now() - providerStarted, status: null,
      publicStatus: 503, category,
    })
    throw new ServiceError(category === 'cancelled' ? 'The request was cancelled.'
      : category === 'provider_timeout' ? 'The AI service timed out. Please try again.'
        : 'The AI service is unavailable. Please try again later.', 503, {
      category, stage, requestId, attempt, retryable: category === 'provider_timeout' && stage === 'generation',
    })
  }

  const upstreamStatus = statusValue(response?.status)
  let providerCode = null
  let providerStatus = null
  const failed = !response.ok
  if (failed) {
    ({ providerCode, providerStatus } = await providerErrorFields(response))
  }
  const category = upstreamStatus === 429 ? 'provider_quota'
    : upstreamStatus === 401 ? 'provider_auth'
      : upstreamStatus === 403 ? 'provider_permission'
        : upstreamStatus === 400 || upstreamStatus === 422 ? 'provider_input' : 'provider_http'
  const publicStatus = upstreamStatus === 429 ? 429
    : upstreamStatus === 400 || upstreamStatus === 422 ? 400 : 503
  logAttempt({
    requestId, stage, model: safeModel, method: safeMethod,
    attempt, inputBytes, reservationDurationMs, headersDurationMs: Date.now() - providerStarted, status: upstreamStatus,
    publicStatus: failed ? publicStatus : upstreamStatus, category: failed ? category : 'success',
    providerCode, providerStatus,
  })
  if (failed) {
    const retryAfterMs = upstreamStatus === 503 ? normalizeRetryAfter(response.headers?.get('Retry-After')) : null
    const retryable = category === 'provider_http' && stage === 'generation' && upstreamStatus === 503
    throw new ServiceError(upstreamStatus === 429
      ? 'The AI service has reached its quota. Please try again later.'
      : upstreamStatus === 400 || upstreamStatus === 422
        ? 'The AI service rejected this request. Please shorten or rephrase it.'
        : 'The AI service is unavailable. Please try again later.', publicStatus, {
      category, upstreamStatus, retryable, retryAfterMs, stage, requestId, attempt, providerCode, providerStatus,
    })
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

export async function embed(text, signal, { requestId, attempt = 1, stage = 'embedding' } = {}) {
  const providerRequestId = normalizeProviderRequestId(requestId)
  const inputBytes = Buffer.byteLength(text, 'utf8')
  if (inputBytes > 2048) {
    logAttempt({
      requestId: providerRequestId, stage, model: EMBEDDING_MODEL, method: 'embedContent',
      attempt, inputBytes, headersDurationMs: 0, status: null, publicStatus: 400, category: 'input',
    })
    throw new ServiceError('Please shorten or narrow the question.', 400, { category: 'input', stage, requestId: providerRequestId, attempt })
  }
  const response = await gemini('embedContent', {
    content: { parts: [{ text }] }, taskType: 'RETRIEVAL_QUERY', outputDimensionality: EMBEDDING_DIMS,
  }, { model: EMBEDDING_MODEL, signal, requestId: providerRequestId, attempt, stage })
  let data
  try { data = await response.json() } catch {
    if (signal?.aborted) throw abortError(signal, providerRequestId, stage, attempt)
    throw new ServiceError('The AI service returned an invalid embedding.', 503, {
      category: 'invalid_output', stage, requestId: providerRequestId, attempt,
    })
  }
  if (data.usageMetadata) console.info(JSON.stringify({
    event: 'embedding:usage', requestId: providerRequestId,
    stage, attempt, inputTokens: data.usageMetadata.promptTokenCount,
  }))
  try {
    if (data.embedding?.values?.length !== EMBEDDING_DIMS) throw new Error('Embedding dimension mismatch')
    return normalize(data.embedding.values)
  } catch {
    if (signal?.aborted) throw abortError(signal, providerRequestId, stage, attempt)
    throw new ServiceError('The AI service returned an invalid embedding.', 503, {
      category: 'invalid_output', stage, requestId: providerRequestId, attempt,
    })
  }
}

function jitteredDelay(random) {
  const value = Number(random())
  const fraction = Number.isFinite(value) ? Math.max(0, Math.min(0.999999, value)) : 0.5
  return 1000 + Math.floor(fraction * 1001)
}

function isRetryableGenerationError(error) {
  return error instanceof ServiceError && error.stage === 'generation' && error.retryable && (
    (error.category === 'provider_http' && error.upstreamStatus === 503)
    || error.category === 'provider_timeout'
  )
}

export function delayWithSignal(delayMs, signal, { requestId, attempt = 1 } = {}) {
  const safeDelay = Number.isFinite(delayMs) ? Math.max(0, Math.min(55000, Math.floor(delayMs))) : 0
  if (signal?.aborted) return Promise.reject(abortError(signal, requestId, 'generation', attempt))
  if (safeDelay === 0) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, safeDelay)
    const onAbort = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', onAbort)
      reject(abortError(signal, requestId, 'generation', attempt))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

export async function withGenerationRetry(operation, {
  signal, requestId: rawRequestId, getRemainingMs, safetyMarginMs = 1000, onRetry, random = Math.random,
} = {}) {
  if (typeof operation !== 'function') throw new TypeError('A provider operation is required.')
  const requestId = normalizeProviderRequestId(rawRequestId)
  let attempt = 1
  while (true) {
    if (signal?.aborted) throw abortError(signal, requestId, 'generation', attempt)
    try {
      return await operation({ signal, requestId, attempt, retryAttempt: attempt > 1 })
    } catch (error) {
      if (signal?.aborted) throw abortError(signal, requestId, 'generation', attempt)
      if (attempt !== 1 || !isRetryableGenerationError(error)) throw error
      const delayMs = error.category === 'provider_timeout'
        ? 0
        : Math.max(jitteredDelay(random), error.retryAfterMs ?? 0)
      let remainingMs = 0
      try {
        if (typeof getRemainingMs === 'function') {
          const measured = Number(getRemainingMs())
          remainingMs = Number.isFinite(measured) ? measured : 0
        }
      } catch { remainingMs = 0 }
      const safety = Number.isFinite(safetyMarginMs) ? Math.max(0, safetyMarginMs) : 1000
      if (remainingMs <= delayMs + safety) throw error
      if (typeof onRetry === 'function') await onRetry(2)
      await delayWithSignal(delayMs, signal, { requestId, attempt })
      if (signal?.aborted) throw abortError(signal, requestId, 'generation', 2)
      try {
        remainingMs = Number(getRemainingMs())
      } catch { remainingMs = 0 }
      if (!Number.isFinite(remainingMs) || remainingMs <= safety) throw error
      attempt = 2
    }
  }
}
