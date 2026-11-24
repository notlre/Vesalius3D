import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import '../api/_lib/gemini.js'
import { RESERVE_PROVIDER } from '../api/_lib/providerBudget.js'

// Exercises the real Redis Lua interpreter with isolated expiring keys; no Gemini requests.
const prefix = `vesalius:quota-test:${randomUUID()}`
const keys = []
async function command(value) {
  const response = await fetch(process.env.UPSTASH_REDIS_REST_URL, {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(value), signal: AbortSignal.timeout(5000),
  })
  assert.equal(response.ok, true)
  const body = await response.json()
  assert.equal(body.error, undefined)
  return body.result
}
async function reserve(name, now, requests, tokens, rpm, tpm, rpd, day = 'day1') {
  const minute = `${prefix}:${name}:minute`
  const daily = `${prefix}:${name}:${day}`
  keys.push(minute, daily)
  return command(['EVAL', RESERVE_PROVIDER, 2, minute, daily, now, requests, tokens, rpm, tpm, rpd, randomUUID()])
}
try {
  assert.equal(await reserve('rpm', 100000, 1, 4, 2, 100, 3), 1)
  assert.equal(await reserve('rpm', 100001, 1, 4, 2, 100, 3), 1)
  assert.equal(await reserve('rpm', 159999, 1, 1, 2, 100, 3), 0)
  assert.equal(await reserve('rpm', 160000, 1, 1, 2, 100, 3), 1)
  assert.equal(await reserve('rpm', 220001, 1, 1, 2, 100, 3), 0)
  assert.equal(await reserve('rpm', 220002, 1, 1, 2, 100, 3, 'day2'), 1)
  assert.equal(await reserve('tokens', 100000, 1, 9, 10, 10, 100), 1)
  assert.equal(await reserve('tokens', 100001, 1, 2, 10, 10, 100), 0)
  assert.equal(await reserve('tokens', 160000, 1, 10, 10, 10, 100), 1)
  assert.equal(await reserve('batch', 100000, 2, 1, 3, 100, 3), 1)
  assert.equal(await reserve('batch', 100001, 2, 1, 3, 100, 3), 0)
  console.log('Live Redis budget checks passed: rolling boundaries, token limits, daily rollover and batch counts.')
} finally {
  if (keys.length) await command(['DEL', ...new Set(keys)])
}
