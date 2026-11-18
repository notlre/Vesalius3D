import regions from '../../src/data/regions.json' with { type: 'json' }
import { canonicalizeAnatomyTerms } from './anatomyTerms.js'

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
  const query = canonicalizeAnatomyTerms(question)
  const asksMuscular = /\b(muscular|muscles?)\b/i.test(query)
  const asksSkeletal = /\b(skeletal|bones?)\b/i.test(query)
  const requestedSystem = asksMuscular === asksSkeletal ? null : asksMuscular ? 'muscular' : 'skeletal'
  const explicit = namedTargets(query, context.system, chunks)
  if (explicit.length) {
    if (requestedSystem && explicit.some(({ system }) => system !== requestedSystem)) {
      return clarify(`The named structure belongs to the ${explicit[0].system} system, but you asked about the ${requestedSystem} system. Please name a structure from the system you want to explore.`)
    }
    return resolved(explicit, query, 'named')
  }
  if (!/\b(this|that|it|its|these|those|selected|left one|right one)\b/i.test(query)) return { kind: 'general', targets: [], query }
  const part = chunks.find((chunk) => chunk.kind === 'part' && chunk.system === context.system && chunk.partId === context.partId)
  const region = chunks.find((chunk) => chunk.kind === 'region' && chunk.system === context.system && chunk.region === context.region)
  const label = regions.regions.find(({ id }) => id === context.region)?.[context.system].label
  if (requestedSystem && requestedSystem !== context.system) {
    const selection = part ? ` The selected ${part.title} belongs to the ${context.system} system.` : ''
    return clarify(`You’re viewing the ${context.system} system${label ? `, ${label}` : ''}.${selection} Which structure would you like explained in relation to the ${requestedSystem} system? Select a part or name it here.`)
  }
  if (part) return resolved([part], `${query} | ${part.title} | ${context.system}`, 'selection')
  if (region) {
    if (/\bparts?\b|\bidentify\b/i.test(query)) return clarify(`You’ve selected ${label}, but no individual part. Which structure do you mean? Select a part in the viewer or name it here.`)
    return resolved([region], `${query} | overview and function of ${region.title} | ${context.system}`, 'selection')
  }
  const previous = messages.filter(({ role }) => role === 'user').at(-2)?.content
  const prior = previous ? namedTargets(canonicalizeAnatomyTerms(previous), context.system, chunks) : []
  if (prior.length) return resolved(prior, `${query} | ${prior.map(({ title }) => title).join('; ')}`, 'history')
  return clarify('No individual part or region is selected. Select a structure in the viewer or name it here so I can explain it.')
}
