import regions from '../../src/data/regions.json' with { type: 'json' }

const normalize = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export function resolveSubject(question, context, chunks, messages = []) {
  const q = ` ${normalize(question)} `
  // Resolve explicit names before pronouns so "this femur" overrides the selection.
  const named = (text) => chunks.filter((chunk) => ['part', 'region'].includes(chunk.kind))
    .map((chunk) => ({ chunk, name: normalize((chunk.structure ?? chunk.title).replace(/\([^)]*\)/g, '')).replace(/ (muscle|bone)$/, '') }))
    .filter(({ name }) => name.length > 2 && text.includes(` ${name} `))
    .sort((a, b) => b.name.length - a.name.length || Number(b.chunk.system === context.system) - Number(a.chunk.system === context.system))[0]?.chunk
  const explicit = named(q)
  if (explicit) {
    const side = question.toLowerCase().match(/\b(left|right)\b/)?.[1] ?? 'right'
    const counterpart = side && explicit.kind === 'part' ? chunks.find((chunk) => chunk.system === explicit.system && chunk.structure === explicit.structure && chunk.side === side) : null
    return { anchor: counterpart ?? explicit, query: question, referring: false }
  }
  const referring = /\b(this|that|it|its|these|those|selected|left one|right one)\b/i.test(question)
  if (!referring) return { query: question, referring: false }
  const part = chunks.find((chunk) => chunk.kind === 'part' && chunk.system === context.system && chunk.partId === context.partId)
  const region = chunks.find((chunk) => chunk.kind === 'region' && chunk.system === context.system && chunk.region === context.region)
  const label = regions.regions.find(({ id }) => id === context.region)?.[context.system].label
  const requestedSystem = /\b(muscular|muscles|musuclar)\b/i.test(question) ? 'muscular' : /\bskeletal\b/i.test(question) ? 'skeletal' : null
  if (requestedSystem && requestedSystem !== context.system && !part) {
    return { clarification: `You’re viewing the ${context.system} system${label ? `, ${label}` : ''}, with no individual part selected. Which structure would you like explained in relation to the ${requestedSystem} system? Select a part or name it here.` }
  }
  if (part) return { anchor: part, query: `${question} | ${part.title} | ${context.system}`, referring: true }
  if (region) {
    if (/\bparts?\b|\bidentify\b/i.test(question)) {
      return { clarification: `You’ve selected ${label}, but no individual part. Which structure do you mean? Select a part in the viewer or name it here.` }
    }
    return { anchor: region, query: `${question} | overview and function of ${region.title} | ${context.system}`, referring: true }
  }
  const previous = messages.filter(({ role }) => role === 'user').at(-2)?.content
  const prior = previous && named(` ${normalize(previous)} `)
  if (prior) return { anchor: prior, query: `${question} | ${prior.title}`, referring: true }
  return { clarification: 'No individual part or region is selected. Select a structure in the viewer or name it here so I can explain it.' }
}
