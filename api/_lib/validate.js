import { systems, regionIds, partById } from './catalog.js'
import regions from '../../src/data/regions.json' with { type: 'json' }
import { ServiceError } from './gemini.js'

export async function validateRequest(request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    throw new ServiceError('Send a JSON request.', 400)
  }
  // Read with a byte cap before parsing, including requests with no Content-Length header.
  const reader = request.body?.getReader()
  if (!reader) throw new ServiceError('A question is required.', 400)
  const bytes = []
  let length = 0
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > 16000) {
        await reader.cancel()
        throw new ServiceError('The request is too large.', 413)
      }
      bytes.push(value)
    }
  } finally { reader.releaseLock() }
  let body
  try { body = JSON.parse(Buffer.concat(bytes).toString('utf8')) } catch {
    throw new ServiceError('Send a valid JSON request.', 400)
  }
  const { messages, context } = body ?? {}
  const references = body?.references ?? []
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 6
    || messages.at(-1)?.role !== 'user') throw new ServiceError('Send up to six messages ending with a question.', 400)
  const latest = messages.at(-1)
  if (typeof latest.content !== 'string' || !latest.content.trim() || latest.content.length > 500) {
    throw new ServiceError('Questions must contain 1–500 characters.', 400)
  }
  if (!context || !systems.includes(context.system)
    || (context.region != null && !regionIds.includes(context.region))
    || (context.partId != null && (!Number.isInteger(context.partId) || !partById(context.system, context.partId)))) {
    throw new ServiceError('Invalid anatomy selection.', 400)
  }
  if (context.partId != null && context.region !== partById(context.system, context.partId).region) {
    throw new ServiceError('The selected part does not belong to this region.', 400)
  }
  if (!Array.isArray(references) || references.length > 5) throw new ServiceError('Add up to five valid anatomy references.', 400)
  const normalizedReferences = references.map((reference) => {
    if (!reference || !systems.includes(reference.system)) throw new ServiceError('Invalid anatomy reference.', 400)
    if (reference.kind === 'model') return { kind: 'model', system: reference.system, label: `${reference.system === 'skeletal' ? 'Skeletal' : 'Muscular'} model` }
    if (reference.kind === 'region' && regionIds.includes(reference.region)) {
      const label = regions.regions.find(({ id }) => id === reference.region)[reference.system].label
      return { kind: 'region', system: reference.system, region: reference.region, label: `${label} · ${reference.system}` }
    }
    if (reference.kind === 'part' && Number.isInteger(reference.partId)) {
      const part = partById(reference.system, reference.partId)
      if (part) return { kind: 'part', system: reference.system, region: part.region, partId: part.id, label: `${part.label} · ${reference.system} · ${regions.regions.find(({ id }) => id === part.region)[reference.system].label}` }
    }
    throw new ServiceError('Invalid anatomy reference.', 400)
  })
  if (new Set(normalizedReferences.map(({ kind, system, region, partId }) => `${kind}:${system}:${region ?? ''}:${partId ?? ''}`)).size !== normalizedReferences.length) {
    throw new ServiceError('Remove duplicate anatomy references.', 400)
  }
  const clean = (text) => text.replace(/\p{Cc}/gu, (character) => '\n\r\t'.includes(character) ? character : '').trim()
  const content = clean(latest.content)
  if (!content) throw new ServiceError('A question is required.', 400)
  const history = messages.slice(0, -1).flatMap((message) => {
    if (!message || !['user', 'assistant'].includes(message.role) || typeof message.content !== 'string') return []
    const trimmed = clean(message.content)
    if (!trimmed) return []
    return [{ role: message.role, content: trimmed.slice(0, message.role === 'assistant' ? 600 : 500) }]
  })
  return {
    messages: [...history, { role: 'user', content }].slice(-4),
    context: { system: context.system, region: context.region, partId: context.partId },
    references: normalizedReferences,
  }
}
