const OPEN = '\uE000'
const CLOSE = '\uE001'
const REFERENCE = /\uE000(skeletal|muscular):(\d+)\uE001/g

export function inlineReferenceToken(system, partId) {
  return `${OPEN}${system}:${partId}${CLOSE}`
}

export function parseNoteBody(body = '') {
  const segments = []
  let cursor = 0

  for (const match of body.matchAll(REFERENCE)) {
    const text = body.slice(cursor, match.index)
    if (text.includes(OPEN) || text.includes(CLOSE)) throw new Error('Note contains an invalid anatomy reference.')
    if (text) segments.push({ type: 'text', text })
    segments.push({ type: 'reference', system: match[1], partId: Number(match[2]), token: match[0] })
    cursor = match.index + match[0].length
  }

  const trailing = body.slice(cursor)
  if (trailing.includes(OPEN) || trailing.includes(CLOSE)) throw new Error('Note contains an invalid anatomy reference.')
  if (trailing) segments.push({ type: 'text', text: trailing })
  return segments
}

export function referencesInNoteBody(body = '') {
  const references = new Map()
  for (const segment of parseNoteBody(body)) {
    if (segment.type === 'reference') references.set(`${segment.system}:${segment.partId}`, {
      system: segment.system,
      partId: segment.partId,
    })
  }
  return [...references.values()]
}
