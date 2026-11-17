import assert from 'node:assert/strict'
import { embed, gemini, TEXT_MODEL } from '../api/_lib/gemini.js'
import { loadKnowledge, retrieve } from '../api/_lib/retrieve.js'
import { resolveSubject } from '../api/_lib/subject.js'
import { makePrompt, validateAnswer } from '../api/_lib/prompt.js'

const kb = await loadKnowledge()
const leg = kb.chunks.find((chunk) => chunk.kind === 'region' && chunk.system === 'skeletal' && chunk.title.includes('Leg'))
const hyoid = kb.chunks.find((chunk) => chunk.structure === 'Hyoid bone')
for (const [question, context] of [
  ['what is this parts function?', { system: 'skeletal', region: 'head-and-neck' }],
  ['what part is this?', { system: 'skeletal', region: 'chest-and-upper-back' }],
  ['what is this part? and what does it do in musuclar system', { system: 'skeletal', region: leg.region }],
  ['how about this?', { system: 'skeletal', region: leg.region }],
  ['what does it do?', { system: hyoid.system, region: hyoid.region, partId: hyoid.partId }],
]) {
  const subject = resolveSubject(question, context, kb.chunks)
  if (subject.clarification) {
    assert.match(subject.clarification, /no individual part/i)
    console.log(JSON.stringify({ question, pass: true, answer: subject.clarification }))
    continue
  }
  const matches = retrieve(kb, await embed(subject.query), { ...context, question, anchor: subject.anchor, side: subject.anchor?.side })
  const response = await gemini('generateContent', {
    systemInstruction: { parts: [{ text: makePrompt(matches, context, subject.anchor) }] },
    contents: [{ role: 'user', parts: [{ text: question }] }],
    generationConfig: { temperature: 0.1, maxOutputTokens: 1500, responseMimeType: 'application/json' },
  }, { model: process.env.GEMINI_MODEL || TEXT_MODEL })
  const data = await response.json()
  const raw = data.candidates?.[0]?.content?.parts.filter((part) => !part.thought).map((part) => part.text ?? '').join('')
  const result = validateAnswer(JSON.parse(raw), matches)
  assert.ok(result.sources.length)
  if (subject.anchor.kind === 'region') assert.ok(!/hyoid|xiphoid/i.test(result.answer))
  else assert.match(result.answer, /hyoid/i)
  console.log(JSON.stringify({ question, pass: true, answer: result.answer, sources: result.sources.map(({ title }) => title) }))
}
