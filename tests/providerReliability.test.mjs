import assert from 'node:assert/strict'
import {
  createProviderRequestId, EMBEDDING_MODEL, embed, gemini, ServiceError, TEXT_MODEL, withGenerationRetry,
} from '../api/_lib/gemini.js'

const savedFetch = globalThis.fetch
const savedInfo = console.info
const savedEnv = Object.fromEntries([
  'GEMINI_API_KEY', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'GEMINI_QUOTA_NAMESPACE',
].map((key) => [key, process.env[key]]))
Object.assign(process.env, {
  GEMINI_API_KEY: 'offline-test-key', UPSTASH_REDIS_REST_URL: 'https://redis.mock',
  UPSTASH_REDIS_REST_TOKEN: 'offline-test-token', GEMINI_QUOTA_NAMESPACE: 'offline-test',
})

const events = []
const reservationIds = []
const logs = []
let providerCalls = 0
let scriptedResponses = []
let quotaAllowed = true
console.info = (...values) => logs.push(values.join(' '))
globalThis.fetch = async (url, options) => {
  const endpoint = String(url)
  if (endpoint === 'https://redis.mock') {
    const command = JSON.parse(options.body)
    assert.equal(command[0], 'EVAL')
    reservationIds.push(command.at(-1))
    events.push('quota')
    const allowed = typeof quotaAllowed === 'function' ? quotaAllowed(reservationIds.length) : quotaAllowed
    return Response.json({ result: allowed ? 1 : 0 })
  }
  if (endpoint.includes('generativelanguage.googleapis.com')) {
    providerCalls++
    events.push('provider')
    const next = scriptedResponses.shift()
    if (next instanceof Error) throw next
    if (typeof next === 'function') return next({ url: endpoint, options })
    assert.ok(next, `Unexpected provider request: ${endpoint}`)
    return next
  }
  throw new Error(`Network access blocked in provider reliability test: ${endpoint}`)
}

const reset = ({ responses = [], allowed = true } = {}) => {
  events.length = 0
  reservationIds.length = 0
  logs.length = 0
  providerCalls = 0
  scriptedResponses = [...responses]
  quotaAllowed = allowed
}
const requestBody = { contents: [{ role: 'user', parts: [{ text: 'PRIVATE_QUESTION' }] }] }
const invoke = (method = 'streamGenerateContent', stage = 'generation') =>
  ({ signal, requestId, attempt }) => gemini(method, requestBody, {
    model: stage === 'embedding' ? EMBEDDING_MODEL : TEXT_MODEL,
    signal, stream: method === 'streamGenerateContent', stage, requestId, attempt,
  })
const retry = (operation, options = {}) => withGenerationRetry(operation, {
  requestId: 'request-test', getRemainingMs: () => 30000, random: () => 0, ...options,
})
const providerEventLogs = () => logs.filter((entry) => entry.includes('"event":"provider:request"')).map((entry) => JSON.parse(entry))

try {
  assert.match(createProviderRequestId(), /^[0-9a-f-]{36}$/i)
  const legacy = new ServiceError('Bad input.', 400)
  assert.equal(legacy.status, 400)
  assert.equal(legacy.category, 'input')
  assert.equal(legacy.upstreamStatus, null)
  assert.equal(legacy.retryable, false)

  reset({ responses: [
    new Response('PRIVATE_UPSTREAM_BODY', { status: 503, headers: { 'Retry-After': '1' } }),
    new Response('accepted', { status: 200 }),
  ] })
  const retries = []
  const accepted = await retry(invoke(), { onRetry: (attempt) => retries.push(attempt) })
  assert.equal(accepted.status, 200)
  assert.deepEqual(events, ['quota', 'provider', 'quota', 'provider'])
  assert.equal(providerCalls, 2)
  assert.deepEqual(retries, [2])
  assert.equal(reservationIds.length, 2)
  assert.match(reservationIds[0], /^request-test:1:/)
  assert.match(reservationIds[1], /^request-test:2:/)
  const successLogs = providerEventLogs()
  assert.equal(successLogs.length, 2)
  assert.ok(successLogs.every(({ requestId, stage, status, inputBytes, attempt }) =>
    requestId === 'request-test' && stage === 'generation' && Number.isInteger(status)
      && Number.isInteger(inputBytes) && inputBytes > 0 && Number.isInteger(attempt)))
  assert.ok(successLogs.every(({ headersDurationMs, publicStatus, status }) => Number.isInteger(headersDurationMs) && publicStatus === status))
  assert.ok(!logs.join('\n').includes('PRIVATE_QUESTION'))
  assert.ok(!logs.join('\n').includes('PRIVATE_UPSTREAM_BODY'))

  reset({ responses: [new Response('ignored', { status: 503, headers: { 'Retry-After': '2' } })] })
  await assert.rejects(gemini('streamGenerateContent', requestBody, {
    model: TEXT_MODEL, stream: true, stage: 'generation', requestId: 'retry-after-test',
  }), (error) => error instanceof ServiceError && error.upstreamStatus === 503 && error.retryAfterMs === 2000)
  assert.equal(providerCalls, 1)
  const failureLog = providerEventLogs()[0]
  assert.equal(failureLog.requestId, 'retry-after-test')
  assert.equal(failureLog.status, 503)
  assert.equal(failureLog.upstreamStatus, 503)

  const refusalCases = [
    { name: 'quota', response: new Response('ignored', { status: 429 }), category: 'provider_quota', status: 429 },
    { name: 'authentication', response: new Response('ignored', { status: 401 }), category: 'provider_auth', status: 503 },
    { name: 'permission', response: new Response('ignored', { status: 403 }), category: 'provider_permission', status: 503 },
    { name: 'invalid provider input', response: Response.json({ error: { code: 400, status: 'INVALID_ARGUMENT', message: 'PRIVATE_PROVIDER_MESSAGE' } }, { status: 400 }), category: 'provider_input', status: 400 },
  ]
  for (const testCase of refusalCases) {
    reset({ responses: [testCase.response] })
    await assert.rejects(retry(invoke()), (error) => error instanceof ServiceError
      && error.category === testCase.category && error.status === testCase.status
      && error.retryable === false && error.upstreamStatus === testCase.response.status)
    assert.equal(providerCalls, 1, `${testCase.name} must not retry`)
  }
  assert.ok(!logs.join('\n').includes('PRIVATE_PROVIDER_MESSAGE'))
  const inputFailureLog = providerEventLogs()[0]
  assert.equal(inputFailureLog.providerCode, 400)
  assert.equal(inputFailureLog.providerStatus, 'INVALID_ARGUMENT')

  reset({ responses: [new Response('ignored', { status: 503 })] })
  await assert.rejects(retry(invoke('embedContent', 'embedding')), (error) => error instanceof ServiceError
    && error.category === 'provider_http' && error.stage === 'embedding'
    && error.upstreamStatus === 503 && error.retryable === false)
  assert.equal(providerCalls, 1, 'embedding failure must not retry')

  reset({ responses: [new TypeError('PRIVATE_NETWORK_DETAIL')] })
  await assert.rejects(retry(invoke()), (error) => error instanceof ServiceError
    && error.category === 'provider_network' && error.retryable === false && error.upstreamStatus === null)
  assert.equal(providerCalls, 1)
  assert.ok(!logs.join('\n').includes('PRIVATE_NETWORK_DETAIL'))

  reset({ responses: [
    Object.assign(new Error('PRIVATE_TIMEOUT_DETAIL'), { name: 'TimeoutError' }),
    new Response('accepted', { status: 200 }),
  ] })
  const timeoutAccepted = await retry(invoke())
  assert.equal(timeoutAccepted.status, 200)
  assert.equal(providerCalls, 2, 'generation timeout must retry once')

  reset({ responses: [
    Object.assign(new Error('PRIVATE_TIMEOUT_DETAIL'), { name: 'TimeoutError' }),
    Object.assign(new Error('PRIVATE_TIMEOUT_DETAIL'), { name: 'TimeoutError' }),
  ] })
  await assert.rejects(retry(invoke()), (error) => error instanceof ServiceError
    && error.category === 'provider_timeout' && error.retryable === true)
  assert.equal(providerCalls, 2, 'two timeouts must stop without a third attempt')

  reset({ responses: [Object.assign(new Error('PRIVATE_TIMEOUT_DETAIL'), { name: 'TimeoutError' })] })
  await assert.rejects(retry(invoke('embedContent', 'embedding')), (error) => error instanceof ServiceError
    && error.category === 'provider_timeout' && error.retryable === false)
  assert.equal(providerCalls, 1, 'embedding timeout must not retry')

  reset({ allowed: false })
  await assert.rejects(retry(invoke()), (error) => error instanceof ServiceError
    && error.category === 'provider_quota' && error.status === 429 && error.upstreamStatus === null)
  assert.equal(providerCalls, 0)
  assert.equal(events.join(','), 'quota')

  reset({ responses: [new Response('ignored', { status: 503 })], allowed: (reservation) => reservation === 1 })
  await assert.rejects(retry(invoke()), (error) => error instanceof ServiceError
    && error.category === 'provider_quota' && error.status === 429)
  assert.equal(providerCalls, 1, 'quota rejection for the second reservation must stop the retry')
  assert.equal(events.join(','), 'quota,provider,quota')

  reset()
  await assert.rejects(retry(({ signal, requestId, attempt }) => gemini('generateContent', { text: 'x'.repeat(19000) }, {
    model: TEXT_MODEL, signal, requestId, attempt,
  })), (error) => error instanceof ServiceError && error.category === 'input' && error.retryable === false)
  assert.equal(events.length, 0, 'invalid input must fail before quota/provider calls')

  reset({ responses: [new Response('ignored', { status: 503, headers: { 'Retry-After': '1' } })] })
  await assert.rejects(retry(invoke(), {
    getRemainingMs: () => 1500, safetyMarginMs: 500,
  }), (error) => error instanceof ServiceError && error.upstreamStatus === 503)
  assert.equal(providerCalls, 1, 'insufficient deadline must skip the retry')

  reset({ responses: [new Response('ignored', { status: 503, headers: { 'Retry-After': '30' } })] })
  await assert.rejects(retry(invoke(), {
    getRemainingMs: () => 20000, safetyMarginMs: 10000,
  }), (error) => error instanceof ServiceError && error.upstreamStatus === 503)
  assert.equal(providerCalls, 1, 'a Retry-After delay that cannot fit must skip the retry')

  reset({ responses: [new Response('ignored', { status: 503, headers: { 'Retry-After': '120' } })] })
  await assert.rejects(retry(invoke(), {
    getRemainingMs: () => 55000, safetyMarginMs: 10000,
  }), (error) => error instanceof ServiceError && error.retryAfterMs === 55001)
  assert.equal(providerCalls, 1, 'a long Retry-After must not be shortened into an early retry')

  reset({ responses: [new Response('ignored', { status: 503 })] })
  await assert.rejects(withGenerationRetry(invoke(), { requestId: 'no-deadline-test', random: () => 0 }),
    (error) => error instanceof ServiceError && error.upstreamStatus === 503)
  assert.equal(providerCalls, 1, 'missing remaining-time callback must fail closed')

  reset({ responses: [new Response('ignored', { status: 503 }), new Response('accepted', { status: 200 })] })
  const retryOrder = []
  const retryAccepted = await retry(async (metadata) => {
    retryOrder.push(`provider:${metadata.attempt}`)
    return invoke()(metadata)
  }, { onRetry: (attempt) => retryOrder.push(`status:${attempt}`) })
  assert.equal(retryAccepted.status, 200)
  assert.deepEqual(retryOrder, ['provider:1', 'status:2', 'provider:2'])

  reset({ responses: [new Response('ignored', { status: 503 })] })
  const cancelController = new AbortController()
  const cancelTimer = setTimeout(() => cancelController.abort(), 20)
  await assert.rejects(retry(invoke(), { signal: cancelController.signal }), (error) =>
    error instanceof ServiceError && error.category === 'cancelled' && error.retryable === false)
  clearTimeout(cancelTimer)
  assert.equal(providerCalls, 1, 'cancellation during backoff must stop retry')

  reset({ responses: [new Response(new ReadableStream({ start(controller) { controller.error(new Error('PRIVATE_STREAM_DETAIL')) } }), { status: 200 })] })
  await assert.rejects(retry(async (metadata) => {
    const response = await invoke() (metadata)
    await response.text()
    return response
  }), /PRIVATE_STREAM_DETAIL/)
  assert.equal(providerCalls, 1, 'stream failures occur after response return and must not retry')

  reset({ responses: [Response.json({
    embedding: { values: Array(768).fill(1) }, usageMetadata: { promptTokenCount: 2 },
  })] })
  const vector = await embed('PRIVATE_EMBED_QUERY', undefined, { requestId: 'embed-test', attempt: 3 })
  assert.equal(vector.length, 768)
  assert.match(reservationIds[0], /^embed-test:3:/)
  const embedLogs = providerEventLogs()
  assert.equal(embedLogs.length, 1)
  assert.equal(embedLogs[0].stage, 'embedding')
  assert.equal(embedLogs[0].attempt, 3)
  const usageLogs = logs.filter((entry) => entry.includes('"event":"embedding:usage"')).map((entry) => JSON.parse(entry))
  assert.equal(usageLogs.length, 1)
  assert.equal(usageLogs[0].requestId, 'embed-test')
  assert.equal(usageLogs[0].stage, 'embedding')
  assert.equal(usageLogs[0].attempt, 3)
  assert.ok(!logs.join('\n').includes('PRIVATE_EMBED_QUERY'))

  console.log('Provider reliability checks passed: structured errors, safe metadata, budgeted generation retry, cancellation, and no-retry cases.')
} finally {
  globalThis.fetch = savedFetch
  console.info = savedInfo
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
}
