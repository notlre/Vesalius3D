import regionData from '../data/regions.json' with { type: 'json' }
import { partById, partsOf } from './parts.js'

const systems = new Set(['skeletal', 'muscular'])

export const referenceKey = (reference) => reference.kind === 'part'
  ? `part:${reference.system}:${reference.partId}`
  : `${reference.kind}:${reference.system}${reference.region ? `:${reference.region}` : ''}`

export function referenceCatalog() {
  const regionById = new Map(regionData.regions.map((region) => [region.id, region]))
  return ['skeletal', 'muscular'].flatMap((system) => [
    { kind: 'model', system, label: `${system === 'skeletal' ? 'Skeletal' : 'Muscular'} model` },
    ...regionData.regions.map(({ id, [system]: region }) => ({ kind: 'region', system, region: id, label: `${region.label} · ${system}` })),
    ...regionData.regions.flatMap(({ id }) => partsOf(system, id, true).map((part) => ({
      kind: 'part', system, region: id, partId: part.id, label: `${part.label} · ${system} · ${regionById.get(id)[system].label}`,
    }))),
  ])
}

function currentReferences(context, part) {
  if (!systems.has(context?.system)) return []
  const current = []
  if (part) {
    const selected = partReference({ system: context.system, region: part.region, partId: part.id })
    if (selected) current.push(selected)
  }
  if (context.region) current.push({ kind: 'region', system: context.system, region: context.region })
  current.push({ kind: 'model', system: context.system })
  return current
}

export function orderReferenceSuggestions(references, context, part) {
  const priority = new Map(currentReferences(context, part).map((reference, index) => [referenceKey(reference), index]))
  return [...references].sort((left, right) => (
    (priority.get(referenceKey(left)) ?? priority.size)
    - (priority.get(referenceKey(right)) ?? priority.size)
  ))
}

export function partLabel(system, partId) {
  return systems.has(system) && Number.isInteger(partId) ? partById(system, partId)?.label ?? null : null
}

export function partReference(target, label = partLabel(target?.system, target?.partId)) {
  if (!target || !systems.has(target.system) || !Number.isInteger(target.partId)) return null
  const part = partById(target.system, target.partId)
  if (!part || part.region !== target.region || label !== part.label) return null
  return { kind: 'part', system: target.system, region: part.region, partId: part.id, label: part.label }
}
