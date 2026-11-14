import index from '../data/parts.index.json' with { type: 'json' }

const catalog = Object.fromEntries(Object.entries(index).map(([system, parts]) => {
  const names = new Map()
  const counts = new Map()
  const entries = parts.map((part) => {
    const name = part.side && part.side !== 'midline'
      ? `${part.structure} (${part.side})`
      : part.structure
    const key = `${part.region}|${name}`
    names.set(key, (names.get(key) ?? 0) + 1)
    return { ...part, name, key }
  })
  return [system, new Map(entries.map(({ key, name, ...part }) => {
    const count = (counts.get(key) ?? 0) + 1
    counts.set(key, count)
    return [part.id, { ...part, label: names.get(key) > 1 ? `${name} #${count}` : name }]
  }))]
}))

export const partById = (system, id) => catalog[system].get(id)

const regions = new Map()

export function partsOf(system, region, showFascia) {
  const key = `${system}|${region}|${showFascia}`
  if (!regions.has(key)) {
    const parts = [...catalog[system].values()]
      .filter((part) => part.region === region && (showFascia || part.kind !== 'fascia'))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))
    regions.set(key, parts)
  }
  return regions.get(key)
}
