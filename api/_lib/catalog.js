import { createHash } from 'node:crypto'
import index from '../../src/data/parts.index.json' with { type: 'json' }
import skeletal from '../../src/data/skeletalDescriptions.json' with { type: 'json' }
import muscular from '../../src/data/muscularDescriptions.json' with { type: 'json' }
import regionData from '../../src/data/regions.json' with { type: 'json' }
import { partById } from '../../src/utils/parts.js'
import documents from './documents.json' with { type: 'json' }

export const systems = ['skeletal', 'muscular']
export const regionIds = regionData.regions.map(({ id }) => id)

export function countPartsByRegion(system) {
  if (!systems.includes(system)) throw new Error('Unknown anatomy system')
  return regionData.regions.map(({ id, [system]: content }) => ({
    id, label: content.label,
    count: index[system].filter((part) => part.region === id).length,
  }))
}

let cachedChunks

export function buildChunks() {
  if (cachedChunks) return cachedChunks
  const chunks = []
  for (const system of systems) {
    const content = system === 'skeletal' ? skeletal : muscular
    for (const entry of index[system]) {
      const part = partById(system, entry.id)
      const definition = content.parts[part.structure]
      const details = Object.entries(definition.details ?? {})
        .map(([label, text]) => `${label}: ${text}`).join(' ')
      chunks.push({
        id: `${system}:part:${part.id}`,
        system, region: part.region, kind: 'part', partId: part.id,
        side: part.side, structure: part.structure, title: part.label,
        text: `${part.label} | ${system} | ${part.region}. ${definition.description} ${details}`.trim(),
        source: { title: `Vesalius3D · ${part.label}`, url: `/explore?system=${system}&region=${part.region}` },
        reference: content.sources[definition.source],
      })
    }
    for (const region of regionData.regions) {
      const text = region[system]
      const source = { title: `Vesalius3D · ${text.label}`, url: `/explore?system=${system}&region=${region.id}` }
      chunks.push({
        id: `${system}:region:${region.id}`, system, region: region.id, kind: 'region',
        title: text.label, text: `${text.label} | ${system}. ${text.description} ${text.detail}`, source,
      })
      text.facts.forEach((fact, number) => chunks.push({
        id: `${system}:fact:${region.id}:${number}`, system, region: region.id, kind: 'fact',
        title: `${text.label} · Worth knowing`, text: `${text.label} | ${system}. ${fact}`, source,
      }))
    }
  }
  return (cachedChunks = chunks.concat(documents))
}

export const fingerprint = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')

export function partPair(system, partId) {
  const part = partById(system, partId)
  if (!part || !['left', 'right'].includes(part.side)) return null
  const ordinal = part.label.match(/ #\d+$/)?.[0] ?? ''
  const pair = buildChunks().filter((chunk) => chunk.kind === 'part' && chunk.system === system
    && chunk.structure === part.structure && chunk.region === part.region
    && ['left', 'right'].includes(chunk.side) && (chunk.title.match(/ #\d+$/)?.[0] ?? '') === ordinal)
  return pair.length === 2 ? pair.sort((a, b) => a.partId - b.partId) : null
}

export { partById }
