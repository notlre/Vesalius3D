import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

// Run with node tests/skeletalDescriptions.test.mjs.
const readData = async (name) => JSON.parse(
  await readFile(new URL('../src/data/' + name, import.meta.url), 'utf8'),
)
const index = await readData('parts.index.json')
const content = await readData('skeletalDescriptions.json')
const regions = await readData('regions.json')

assert.equal(index.skeletal.length, 216)
assert.deepEqual(
  Object.keys(content.parts).sort(),
  [...new Set(index.skeletal.map((part) => part.structure))].sort(),
)

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: InfoPanel } = await server.ssrLoadModule('/src/components/explore/InfoPanel.jsx')
  const { partById } = await server.ssrLoadModule('/src/utils/parts.js')
  const render = (props) => renderToStaticMarkup(createElement(InfoPanel, {
    system: 'skeletal', onSelectPart() {}, ...props,
  }))
  for (const entry of index.skeletal) {
    const part = partById('skeletal', entry.id)
    const definition = content.parts[entry.structure]
    assert.ok(definition.description.trim(), entry.structure)
    assert.ok(content.sources[definition.source]?.url, entry.structure)
    const html = render({ region: entry.region, part })
    assert.ok(html.includes('id="selected-part-heading"'), entry.structure)
    assert.ok(html.includes(definition.description), entry.structure)
    assert.ok(html.includes(content.sources[definition.source].url), entry.structure)
    if (definition.details) assert.ok(html.includes('<dl'), entry.structure)
  }
  for (const region of regions.regions) {
    const html = render({ region: region.id, part: null })
    const description = renderToStaticMarkup(createElement('p', null, region.skeletal.description)).slice(3, -4)
    assert.ok(html.includes(description))
    assert.ok(!html.includes('id="selected-part-heading"'))
  }
  const muscle = index.muscular[0]
  assert.ok(render({
    system: 'muscular', region: muscle.region, part: partById('muscular', muscle.id),
  }).includes('A description for this part is being prepared.'))
  console.log('Passed all 216 skeletal descriptions, region views, and muscular fallback.')
} finally {
  await server.close()
}
