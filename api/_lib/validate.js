import { systems, regionIds, partById } from './catalog.js'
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
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 6
    || messages.at(-1)?.role !== 'user') throw new ServiceError('Send up to six messages ending with a question.', 400)
  for (const message of messages) {
    if (!message || !['user', 'assistant'].includes(message.role) || typeof message.content !== 'string'
      || !message.content.trim() || message.content.length > (message.role === 'user' ? 500 : 3000)) {
      throw new ServiceError('Questions must contain 1–500 characters.', 400)
    }
  }
  if (!context || !systems.includes(context.system)
    || (context.region != null && !regionIds.includes(context.region))
    || (context.partId != null && (!Number.isInteger(context.partId) || !partById(context.system, context.partId)))) {
    throw new ServiceError('Invalid anatomy selection.', 400)
  }
  if (context.partId != null && context.region !== partById(context.system, context.partId).region) {
    throw new ServiceError('The selected part does not belong to this region.', 400)
  }
  const cleaned = messages.map(({ role, content }) => ({
    role, content: content.replace(/\p{Cc}/gu, (character) => '\n\r\t'.includes(character) ? character : '').trim(),
  }))
  if (cleaned.some(({ content }) => !content)) throw new ServiceError('A question is required.', 400)
  return {
    messages: cleaned,
    context: { system: context.system, region: context.region, partId: context.partId },
  }
}
