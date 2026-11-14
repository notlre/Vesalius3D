import { createHmac, randomUUID } from 'node:crypto'
import { ServiceError } from './gemini.js'

// Reserve all quotas and a bounded concurrency lease in one atomic operation.
const RESERVE = `
redis.call('ZREMRANGEBYSCORE', KEYS[4], '-inf', ARGV[1])
if tonumber(redis.call('GET', KEYS[1]) or '0') >= 20
or tonumber(redis.call('GET', KEYS[2]) or '0') >= 200
or tonumber(redis.call('GET', KEYS[3]) or '0') >= 10
or redis.call('ZCARD', KEYS[4]) >= 2 then return 0 end
for i = 1, 3 do
  redis.call('INCR', KEYS[i])
  redis.call('EXPIRE', KEYS[i], ARGV[i + 3])
end
redis.call('ZADD', KEYS[4], ARGV[2], ARGV[3])
redis.call('EXPIRE', KEYS[4], 90)
return 1
`

async function redis(command) {
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = process.env
  if (!url || !token) throw new ServiceError('Chat limits are not configured yet.')
  const response = await fetch(url, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command), signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) throw new ServiceError('Chat is temporarily unavailable.')
  const data = await response.json()
  if (data.error) throw new ServiceError('Chat is temporarily unavailable.')
  return data.result
}

export async function reserveRequest(request) {
  const ip = request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()
    ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local'
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!token) throw new ServiceError('Chat limits are not configured yet.')
  const digest = createHmac('sha256', token).update(ip).digest('hex').slice(0, 32)
  const prefix = `vesalius:chat:${process.env.VERCEL_ENV ?? 'development'}`
  const now = Date.now()
  const keys = [
    `${prefix}:ip:${digest}:${Math.floor(now / 3600000)}`,
    `${prefix}:day:${Math.floor(now / 86400000)}`,
    `${prefix}:minute:${Math.floor(now / 60000)}`,
    `${prefix}:active`,
  ]
  const lease = randomUUID()
  const allowed = await redis(['EVAL', RESERVE, 4, ...keys, now, now + 60000, lease, 3700, 86500, 120])
  if (allowed !== 1) throw new ServiceError('Chat is busy or its usage limit has been reached. Please try again later.', 429)
  return async () => { await redis(['ZREM', keys[3], lease]) }
}
