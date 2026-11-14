// Decode only complete JSON string characters while the structured answer arrives.
export function answerPrefix(raw) {
  const start = /"answer"\s*:\s*"/.exec(raw)
  if (!start) return ''
  const begin = start.index + start[0].length
  let end = begin
  while (end < raw.length) {
    if (raw[end] === '"') break
    if (raw[end] === '\\') {
      const size = raw[end + 1] === 'u' ? 6 : 2
      if (end + size > raw.length) break
      end += size
    } else end++
  }
  try { return JSON.parse('"' + raw.slice(begin, end) + '"') } catch { return '' }
}

export async function* geminiEvents(body) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop()
      if (done && buffer.trim()) lines.push(buffer)
      for (const line of lines) {
        if (!line.startsWith('data:')) continue
        const text = line.slice(5).trim()
        if (text && text !== '[DONE]') yield JSON.parse(text)
      }
      if (buffer.length > 65536) throw new Error('Provider response too large')
      if (done) break
    }
  } finally { reader.releaseLock() }
}
