import regionData from '../data/regions.json' with { type: 'json' }
import { partsOf } from './parts.js'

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

export function currentReference(context, part) {
  if (part) return { kind: 'part', system: context.system, region: part.region, partId: part.id }
  if (context.region) return { kind: 'region', system: context.system, region: context.region }
  return { kind: 'model', system: context.system }
}
