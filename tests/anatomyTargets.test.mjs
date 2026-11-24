import assert from 'node:assert/strict'
import index from '../src/data/parts.index.json' with { type: 'json' }
import { validateFocusTarget, validateFocusGroup, groupTargets } from '../src/utils/anatomyTargets.js'

const part = index.muscular.find(({ region }) => region === 'chest-and-upper-back')
const other = index.muscular.find(({ region }) => region === 'leg-and-foot')
const target = { system: 'muscular', region: part.region, partId: part.id }
assert.deepEqual(validateFocusTarget(target), target)
assert.equal(validateFocusTarget({ ...target, system: '__proto__' }), null)
assert.equal(validateFocusTarget({ ...target, region: other.region }), null)
assert.equal(validateFocusTarget({ ...target, partId: String(part.id) }), null)
assert.deepEqual(validateFocusTarget({ system: 'skeletal' }), { system: 'skeletal', region: null, partId: null })
const group = { system: 'muscular', region: part.region, partIds: [part.id] }
assert.deepEqual(validateFocusGroup(group), group)
assert.equal(validateFocusGroup({ ...group, partIds: [] }), null)
assert.equal(validateFocusGroup({ ...group, partIds: [part.id, part.id] }), null)
assert.equal(validateFocusGroup({ ...group, partIds: [part.id, other.id] }), null)
assert.equal(validateFocusGroup({ ...group, partIds: [-1] }), null)
const entries = index.muscular.filter(({ region }) => region === part.region).slice(0, 13)
assert.equal(validateFocusGroup({ ...group, partIds: entries.map(({ id }) => id) }), null)
assert.equal(validateFocusGroup({ ...group, partIds: entries.slice(0, 12).map(({ id }) => id) }).partIds.length, 12)
const groups = groupTargets([target, target, { system: 'muscular', region: other.region, partId: other.id }])
assert.equal(groups.length, 2)
assert.ok(groups.every(({ partIds }) => partIds.length === 1))
assert.deepEqual(groups.map(({ region }) => region), [part.region, other.region].sort())
console.log('Anatomy target checks passed: catalog validation, group bounds and deterministic grouping.')
