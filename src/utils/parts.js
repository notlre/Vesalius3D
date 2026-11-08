import index from '../data/parts.index.json'

const cache = new Map()

/**
 * Names of the parts in one region of one system, sorted. Left and right
 * copies share a name, so each name appears once. Fascia is not listed
 * because the viewer hides it.
 */
export function partsOf(system, region) {
  const key = `${system}|${region}`
  if (!cache.has(key)) {
    const names = new Set()
    for (const p of index[system] ?? []) {
      if (p.region === region && p.kind !== 'fascia') names.add(p.structure)
    }
    cache.set(key, [...names].sort((a, b) => a.localeCompare(b)))
  }
  return cache.get(key)
}