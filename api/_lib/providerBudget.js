import { randomUUID } from 'node:crypto'

export const pacificDate = (now = Date.now()) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date(now))

export const budgets = {
  'gemini-3.1-flash-lite': { rpm: 10, tpm: 200000, rpd: 400 },
  'gemini-3.5-flash-lite': { rpm: 15, tpm: 250000, rpd: 500 },
  'gemini-embedding-001': { rpm: 60, tpm: 24000, rpd: 800 },
}

// Each sorted-set member stores its reserved request and token costs. All clients share this ledger.
export const RESERVE_PROVIDER = `
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[1] - 60000)
local requests, tokens = 0, 0
for _, entry in ipairs(redis.call('ZRANGE', KEYS[1], 0, -1)) do
  local r, t = string.match(entry, '^(%d+):(%d+):')
  requests = requests + tonumber(r)
  tokens = tokens + tonumber(t)
end
local daily = tonumber(redis.call('GET', KEYS[2]) or '0')
if requests + tonumber(ARGV[2]) > tonumber(ARGV[4])
or tokens + tonumber(ARGV[3]) > tonumber(ARGV[5])
or daily + tonumber(ARGV[2]) > tonumber(ARGV[6]) then return 0 end
redis.call('ZADD', KEYS[1], ARGV[1], ARGV[2] .. ':' .. ARGV[3] .. ':' .. ARGV[7])
redis.call('EXPIRE', KEYS[1], 120)
redis.call('INCRBY', KEYS[2], ARGV[2])
redis.call('EXPIRE', KEYS[2], 259200)
return 1
`

export async function reserveProvider(model, body, signal, { requestId, attempt = 1 } = {}) {
  signal?.throwIfAborted()
  const namespace = process.env.GEMINI_QUOTA_NAMESPACE
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!namespace || !url || !token) throw new Error('Provider quota accounting is not configured')
  const budget = budgets[model]
  if (!budget) throw new Error('Model has no approved free-tier budget')
  const requests = body.requests ?? [body]
  const cost = Buffer.byteLength(JSON.stringify(body), 'utf8') + 1024 * requests.length
  const prefix = `vesalius:provider:${namespace}:${model}`
  const requestPart = typeof requestId === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/.test(requestId)
    ? requestId : randomUUID()
  const attemptPart = Number.isInteger(attempt) && attempt > 0 && attempt <= 100 ? attempt : 1
  const reservationId = `${requestPart}:${attemptPart}:${randomUUID()}`
  const command = ['EVAL', RESERVE_PROVIDER, 2, `${prefix}:minute`, `${prefix}:${pacificDate()}`,
    Date.now(), requests.length, cost, budget.rpm, budget.tpm, budget.rpd, reservationId]
  const response = await fetch(url, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command), signal: AbortSignal.any([signal ?? new AbortController().signal, AbortSignal.timeout(5000)]),
  })
  if (!response.ok) throw new Error('Provider quota accounting is unavailable')
  const result = await response.json()
  if (result.error) throw new Error('Provider quota accounting is unavailable')
  return result.result === 1
}
