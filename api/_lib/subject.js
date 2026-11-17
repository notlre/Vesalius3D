import regions from '../../src/data/regions.json' with { type: 'json' }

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

function namedTargets(question, system, chunks) {
  const text = ` ${normalize(question)} `
  const occupied = []
  const targets = []
  for (const [name, entries] of nameIndex(chunks)) {
    let start = text.indexOf(` ${name} `)
    while (start >= 0) {
      const end = start + name.length + 2
      if (!occupied.some(([a, b]) => start < b - 1 && end - 1 > a)) {
        occupied.push([start, end])
        const before = text.slice(0, start).match(/(?:left|right|left and right|right and left)\s*$/)?.[0] ?? ''
        const after = text.slice(end - 1).match(/^\s*(?:bone|muscle)?\s*(left|right)?\s*(\d+)?/)
        const sides = [...new Set(`${before} ${after?.[1] ?? ''}`.match(/left|right/g) ?? ['right'])]
        const ordinal = after?.[2]
        const candidates = entries.filter((entry) => !ordinal || entry.title.endsWith(` #${ordinal}`))
        const preferred = candidates.some((entry) => entry.system === system) ? candidates.filter((entry) => entry.system === system) : candidates
        for (const side of sides) {
          const target = preferred.find((entry) => entry.side === side) ?? preferred[0]
          if (target && !targets.some(({ id }) => id === target.id)) targets.push(target)
        }
      }
      start = text.indexOf(` ${name} `, start + 1)
    }
  }
  return targets
}

const resolved = (targets, query, origin) => ({ kind: targets.length > 1 ? 'multiple' : 'single', targets, query, origin })
const clarify = (clarification) => ({ kind: 'clarification', targets: [], clarification })

export function resolveSubject(question, context, chunks, messages = []) {
  const explicit = namedTargets(question, context.system, chunks)
  if (explicit.length) return resolved(explicit, question, 'named')
  if (!/\b(this|that|it|its|these|those|selected|left one|right one)\b/i.test(question)) return { kind: 'general', targets: [], query: question }
  const part = chunks.find((chunk) => chunk.kind === 'part' && chunk.system === context.system && chunk.partId === context.partId)
  const region = chunks.find((chunk) => chunk.kind === 'region' && chunk.system === context.system && chunk.region === context.region)
  const label = regions.regions.find(({ id }) => id === context.region)?.[context.system].label
  const requestedSystem = /\b(muscular|muscles|musuclar)\b/i.test(question) ? 'muscular' : /\bskeletal\b/i.test(question) ? 'skeletal' : null
  if (requestedSystem && requestedSystem !== context.system && !part) return clarify(`You’re viewing the ${context.system} system${label ? `, ${label}` : ''}, with no individual part selected. Which structure would you like explained in relation to the ${requestedSystem} system? Select a part or name it here.`)
  if (part) return resolved([part], `${question} | ${part.title} | ${context.system}`, 'selection')
  if (region) {
    if (/\bparts?\b|\bidentify\b/i.test(question)) return clarify(`You’ve selected ${label}, but no individual part. Which structure do you mean? Select a part in the viewer or name it here.`)
    return resolved([region], `${question} | overview and function of ${region.title} | ${context.system}`, 'selection')
  }
  const previous = messages.filter(({ role }) => role === 'user').at(-2)?.content
  const prior = previous ? namedTargets(previous, context.system, chunks) : []
  if (prior.length) return resolved(prior, `${question} | ${prior.map(({ title }) => title).join('; ')}`, 'history')
  return clarify('No individual part or region is selected. Select a structure in the viewer or name it here so I can explain it.')
}
