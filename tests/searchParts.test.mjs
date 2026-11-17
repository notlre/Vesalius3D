import assert from 'node:assert/strict'
import { searchParts } from '../src/utils/searchParts.js'

const parts = ['Femur (left)', 'Femur (right)', 'Frontal bone', 'Sternocleidomastoid (left)', 'Eighth rib (left)', 'Rib #1', 'Rib #10'].map((label) => ({ label }))
const find = (query) => searchParts(parts, query).map(({ label }) => label)
assert.deepEqual(find('  LEFT, fémur! '), ['Femur (left)'])
assert.deepEqual(find('femru'), ['Femur (left)', 'Femur (right)'])
assert.deepEqual(find('femr'), ['Femur (left)', 'Femur (right)'])
assert.deepEqual(find('frontl bone'), ['Frontal bone'])
assert.deepEqual(find('sternocleidomastiod'), ['Sternocleidomastoid (left)'])
assert.deepEqual(find('bone frontal'), ['Frontal bone'])
assert.deepEqual(find('fem'), ['Femur (left)', 'Femur (right)'])
assert.deepEqual(find('rib 1'), ['Rib #1'])
assert.deepEqual(find('femur right'), ['Femur (right)'])
assert.deepEqual(find('zzzzzz'), [])
assert.equal(searchParts(parts, ''), parts)
assert.equal(searchParts(parts, '---'), parts)
assert.equal(find('rib')[0], 'Eighth rib (left)')
console.log('Part search checks passed.')
