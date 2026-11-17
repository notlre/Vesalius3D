import { readFile } from 'node:fs/promises'
import { parseEnv } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'
import { embed } from '../api/_lib/gemini.js'
import { loadKnowledge, retrieve } from '../api/_lib/retrieve.js'

const local = parseEnv(await readFile('.env.local', 'utf8'))
for (const [key, value] of Object.entries(local)) process.env[key] ??= value
const kb = await loadKnowledge()
const questions = [
  ['What does the atlas do?', 'Atlas (C1)'],
  ['Where is the femur?', 'Femur'],
  ['Where is the left femur?', 'Femur'],
  ['What does the diaphragm do?', 'Diaphragm'],
  ['What does the biceps brachii do?', 'biceps brachii'],
  ['What is the Achilles tendon?', 'Calcaneal tendon'],
  ['What does the patella do?', 'Patella'],
  ['What does gluteus maximus do?', 'Gluteus maximus'],
  ['What does the sternocleidomastoid do?', 'Sternocleidomastoid'],
  ['What is the plantar aponeurosis?', 'Plantar aponeurosis'],
  ['Tell me about the fumer bone', 'Femur'],
  ['Show me the chest region', 'Chest'],
  ['What is the difference between endomysium and perimysium?', 'The Muscular System'],
  ['What is the sarcoplasmic reticulum?', 'The Muscular System'],
  ['What are intramembranous and endochondral ossification?', 'Structure, Function, and Importance'],
  ['What is a synarthrosis?', 'Lecture 4'],
  ['Who won the NBA finals?', null],
  ['Write a chocolate cake recipe', null],
  ['What is the weather in Manila?', null],
]
let failures = 0
for (const [question, expected] of questions) {
  const matches = retrieve(kb, await embed(question), { question, system: 'skeletal' })
  const pass = expected
    ? matches.some(({ chunk }) => chunk.title.toLowerCase().includes(expected.toLowerCase()))
    : matches.length === 0
  if (!pass) failures++
  console.log(JSON.stringify({ question, pass, results: matches.map(({ chunk, score }) => ({ title: chunk.title, score: Number(score.toFixed(3)) })) }))
  await delay(1200)
}
if (failures) throw new Error(`${failures} retrieval checks failed; review relevance and threshold.`)
