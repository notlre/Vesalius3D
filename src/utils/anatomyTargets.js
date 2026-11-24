import regionData from '../data/regions.json' with { type: 'json' }
import { partById } from './parts.js'

const systems = new Set(['skeletal', 'muscular'])
const regions = new Set(regionData.regions.map(({ id }) => id))

export function validateFocusTarget(target) {
  if (!target || !systems.has(target.system) || (target.region != null && !regions.has(target.region))) return null
  if (target.partId != null) {
    if (!Number.isInteger(target.partId)) return null
    const part = partById(target.system, target.partId)
    if (!part || part.region !== target.region) return null
  }
  return { system: target.system, region: target.region ?? null, partId: target.partId ?? null }
}

export function validateFocusGroup(group) {
  if (!group || !systems.has(group.system) || !regions.has(group.region)
    || !Array.isArray(group.partIds) || !group.partIds.length || group.partIds.length > 12
    || new Set(group.partIds).size !== group.partIds.length
    || group.partIds.some((partId) => !Number.isInteger(partId)
      || partById(group.system, partId)?.region !== group.region)) return null
  return { system: group.system, region: group.region, partIds: [...group.partIds] }
}

// Each group can be rendered by one system and one region in the current viewer.
export function groupTargets(targets) {
  const groups = new Map()
  for (const raw of targets) {
    const target = validateFocusTarget(raw)
    if (!target || target.partId == null) continue
    const key = `${target.system}:${target.region}`
    if (!groups.has(key)) groups.set(key, { system: target.system, region: target.region, partIds: [] })
    const group = groups.get(key)
    if (!group.partIds.includes(target.partId) && group.partIds.length < 12) group.partIds.push(target.partId)
  }
  return [...groups.values()].sort((a, b) => b.partIds.length - a.partIds.length
    || a.region.localeCompare(b.region) || a.system.localeCompare(b.system))
}
