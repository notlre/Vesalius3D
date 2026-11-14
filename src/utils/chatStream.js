export async function readEvents(body, onEvent) {
  if (!body) throw new Error('No response stream')
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop()
      for (const line of lines) if (line.trim()) onEvent(JSON.parse(line))
      if (buffer.length > 65536) throw new Error('Response is too large')
      if (done) break
    }
    if (buffer.trim()) onEvent(JSON.parse(buffer))
  } finally { reader.releaseLock() }
}
