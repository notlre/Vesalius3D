import { partById } from './parts.js'
import { parseNoteBody } from './noteContent.js'

export const MAX_TITLE = 120
export const MAX_NOTE_BODY = 20_000
export const MAX_REFERENCES = 20

export function validateNotePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Note data is invalid.')
  }
  const rawTitle = payload.title ?? ''
  if (typeof rawTitle !== 'string') throw new Error('Title must be text.')
  if (rawTitle.length > MAX_TITLE) throw new Error(`Title must be ${MAX_TITLE} characters or fewer.`)
  const title = rawTitle.trim() || 'Untitled note'

  const rawBody = payload.body ?? ''
  if (typeof rawBody !== 'string') throw new Error('Note body must be text.')

  let segments
  try {
    segments = parseNoteBody(rawBody)
  } catch {
    throw new Error('Note contains an invalid anatomy reference.')
  }

  let visibleLength = 0
  const inlineUnique = new Map()
  for (const segment of segments) {
    if (segment.type === 'text') {
      visibleLength += segment.text.length
      continue
    }
    const part = partById(segment.system, segment.partId)
    if (!part) throw new Error('A referenced anatomy part does not exist.')
    visibleLength += part.label.length
    inlineUnique.set(`${segment.system}:${segment.partId}`, { system: segment.system, partId: segment.partId })
  }

  if (visibleLength > MAX_NOTE_BODY) throw new Error(`Note body must be ${MAX_NOTE_BODY} characters or fewer.`)
  if (inlineUnique.size > MAX_REFERENCES) throw new Error(`A note can reference at most ${MAX_REFERENCES} unique parts.`)

  let references = [...inlineUnique.values()]
  if (payload.references !== undefined) {
    if (!Array.isArray(payload.references)) throw new Error('References must be an array.')
    if (payload.references.length > MAX_REFERENCES) throw new Error(`A note can have at most ${MAX_REFERENCES} references.`)
    const submitted = new Map()
    for (const ref of payload.references) {
      if (!ref || typeof ref !== 'object' || !['skeletal', 'muscular'].includes(ref.system) || !Number.isInteger(ref.partId)) {
        throw new Error('Reference system or partId is invalid.')
      }
      if (!partById(ref.system, ref.partId)) throw new Error('A referenced anatomy part does not exist.')
      submitted.set(`${ref.system}:${ref.partId}`, { system: ref.system, partId: ref.partId })
    }
    if (inlineUnique.size > 0) {
      if (submitted.size !== inlineUnique.size || [...inlineUnique.keys()].some((key) => !submitted.has(key))) {
        throw new Error('References must match the anatomy links in the note.')
      }
    } else {
      references = [...submitted.values()]
    }
  }

  return { title, body: rawBody, references }
}

export function enrichNoteReferences(references = []) {
  return references.map(({ system, partId, part_id }) => {
    const id = Number(partId ?? part_id)
    const part = partById(system, id)
    return part ? { system, partId: id, regionId: part.region, label: part.label } : null
  }).filter(Boolean)
}
