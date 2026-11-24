import { canonicalizeAnatomyTerms } from './anatomyTerms.js'
import modelOverviews from '../../src/data/modelOverviews.json' with { type: 'json' }

const normalize = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const indexes = new WeakMap()

function nameIndex(chunks) {
  if (!indexes.has(chunks)) {
    const names = new Map()
    for (const chunk of chunks) {
      if (!['part', 'region'].includes(chunk.kind)) continue
      const name = normalize((chunk.structure ?? chunk.title).replace(/\([^)]*\)/g, '')).replace(/ (muscle|bone)$/, '')
      if (name.length <= 2) continue
      if (!names.has(name)) names.set(name, [])
      names.get(name).push(chunk)
    }
    indexes.set(chunks, [...names].sort((a, b) => b[0].length - a[0].length))
  }
  return indexes.get(chunks)
}

function namedTargets(question, system, chunks, preferredParts = []) {
  const text = ` ${normalize(question)} `
  const occupied = []
  const targets = []
  const defaultedPartIds = new Set()
  const ambiguousNames = []
  for (const [name, entries] of nameIndex(chunks)) {
    let start = text.indexOf(` ${name} `)
    while (start >= 0) {
      const end = start + name.length + 2
      if (!occupied.some(([a, b]) => start < b - 1 && end - 1 > a)) {
        occupied.push([start, end])
        const before = text.slice(0, start).match(/(?:left|right|left and right|right and left)\s*$/)?.[0] ?? ''
        const after = text.slice(end - 1).match(/^\s*(?:bone|muscle)?\s*(left|right)?\s*(\d+)?/)
        const statedSides = [...new Set(`${before} ${after?.[1] ?? ''}`.match(/left|right/g) ?? [])]
        const sides = statedSides.length ? statedSides : ['right']
        const ordinal = after?.[2]
        const candidates = entries.filter((entry) => !ordinal || entry.title.endsWith(` #${ordinal}`))
        const referenceMatches = preferredParts.filter((part) => candidates.some((entry) => entry.id === part.id))
        const systems = new Set(candidates.map(({ system: candidateSystem }) => candidateSystem))
        const preferredSystem = system ?? (new Set(referenceMatches.map(({ system: candidateSystem }) => candidateSystem)).size === 1
          ? referenceMatches[0].system : null)
        if (!preferredSystem && systems.size > 1) {
          ambiguousNames.push(name)
          start = text.indexOf(` ${name} `, start + 1)
          continue
        }
        const preferred = preferredSystem && candidates.some((entry) => entry.system === preferredSystem)
          ? candidates.filter((entry) => entry.system === preferredSystem) : candidates
        const referenced = !statedSides.length && preferredParts.filter((part) => part.system === preferred[0]?.system
          && normalize(part.structure) === name && preferred.some((entry) => entry.id === part.id))
        for (const side of sides) {
          const target = referenced.length
            ? referenced.find((part) => part.side === side) ?? referenced[0]
            : preferred.find((entry) => entry.side === side) ?? preferred[0]
          if (target) {
            if (!statedSides.length && !referenced.length && target.side === 'right') defaultedPartIds.add(target.id)
            if (!targets.some(({ id }) => id === target.id)) targets.push(target)
          }
        }
      }
      start = text.indexOf(` ${name} `, start + 1)
    }
  }
  return { targets, defaultedPartIds: [...defaultedPartIds], ambiguousNames: [...new Set(ambiguousNames)] }
}

const resolved = (targets, query, origin) => ({ kind: targets.length > 1 ? 'multiple' : 'single', targets, query, origin })
const clarify = (clarification) => ({ kind: 'clarification', targets: [], clarification })

export function resolveSubject(question, _context, chunks, _messages = [], references = []) {
  void _messages
  const query = canonicalizeAnatomyTerms(question)
  const asksMuscular = /\b(muscular|muscles?)\b/i.test(query)
  const asksSkeletal = /\b(skeletal|bones?)\b/i.test(query)
  const mentionedSystem = asksMuscular === asksSkeletal ? null : asksMuscular ? 'muscular' : 'skeletal'
  const attachedTargets = references.flatMap((reference) => {
    if (reference.kind === 'model') return []
    return chunks.filter((chunk) => chunk.system === reference.system
      && (reference.kind === 'part' ? chunk.kind === 'part' && chunk.partId === reference.partId
        : chunk.kind === 'region' && chunk.region === reference.region))
  })
  const referenceSystems = new Set(references.map(({ system }) => system))
  const requestedSystem = mentionedSystem ?? (referenceSystems.size === 1 ? [...referenceSystems][0] : null)
  const explicit = namedTargets(query, requestedSystem, chunks, attachedTargets)
  if (explicit.ambiguousNames.length) return clarify(`Which system do you mean for ${explicit.ambiguousNames.join(', ')}: skeletal or muscular?`)
  const targets = [...attachedTargets, ...explicit.targets]
  const uniqueTargets = [...new Map(targets.map((target) => [target.id, target])).values()]
  const models = references.filter(({ kind }) => kind === 'model').map((reference) => ({
    id: `model:${reference.system}`, kind: 'model', system: reference.system,
    title: `${reference.system === 'skeletal' ? 'Skeletal' : 'Muscular'} model`,
    text: modelOverviews[reference.system],
    source: { title: `Vesalius3D · ${reference.system === 'skeletal' ? 'Skeletal' : 'Muscular'} model`, url: `/explore?system=${reference.system}` },
  }))
  if (uniqueTargets.length || models.length) {
    const labels = [...uniqueTargets.map(({ title }) => title), ...models.map(({ title }) => title)]
    return {
      ...resolved(uniqueTargets, `${query} | ${labels.join('; ')}`, references.length ? 'reference' : 'named'),
      models, referenceIds: attachedTargets.map(({ id }) => id),
      defaultedSidePartIds: explicit.defaultedPartIds,
    }
  }
  if (/\b(this|that|it|its|these|those|selected|left one|right one|here|there)\b/i.test(query)) {
    return clarify('Add an anatomy reference or name the model, region, or part you mean.')
  }
  return { kind: 'general', targets: [], models: [], query, defaultedSidePartIds: [] }
}
