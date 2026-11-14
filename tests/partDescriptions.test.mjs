import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

// Run with node tests/partDescriptions.test.mjs.
const readData = async (name) => JSON.parse(
  await readFile(new URL('../src/data/' + name, import.meta.url), 'utf8'),
)
const index = await readData('parts.index.json')
const descriptions = {
  skeletal: await readData('skeletalDescriptions.json'),
  muscular: await readData('muscularDescriptions.json'),
}
const regions = await readData('regions.json')

assert.equal(index.skeletal.length, 216)
assert.equal(index.muscular.length, 563)
const escapeText = (text) => renderToStaticMarkup(createElement('p', null, text)).slice(3, -4)

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: InfoPanel } = await server.ssrLoadModule('/src/components/explore/InfoPanel.jsx')
  const { partById } = await server.ssrLoadModule('/src/utils/parts.js')
  const render = (props) => renderToStaticMarkup(createElement(InfoPanel, {
    showFascia: true, onSelectPart() {}, ...props,
  }))
  for (const [system, content] of Object.entries(descriptions)) {
    assert.deepEqual(
      Object.keys(content.parts).sort(),
      [...new Set(index[system].map((part) => part.structure))].sort(),
    )
    for (const entry of index[system]) {
      const part = partById(system, entry.id)
      const definition = content.parts[entry.structure]
      assert.ok(definition.description.trim(), entry.structure)
      assert.ok(content.sources[definition.source]?.url, entry.structure)
      const html = render({ system, region: entry.region, part })
      assert.ok(html.includes('id="selected-part-heading"'), entry.structure)
      assert.ok(html.includes(escapeText(part.label)), entry.structure)
      assert.ok(html.includes(escapeText(definition.description)), entry.structure)
      assert.ok(html.includes(content.sources[definition.source].url), entry.structure)
      assert.ok(html.indexOf('type="search"') < html.indexOf('<h2'), entry.structure)
      if (definition.details) assert.ok(html.includes('<dl'), entry.structure)
    }
    for (const region of regions.regions) {
      const html = render({ system, region: region.id, part: null })
      assert.ok(html.includes(escapeText(region[system].description)))
      assert.ok(!html.includes('id="selected-part-heading"'))
      assert.ok(html.indexOf('type="search"') < html.indexOf('<h2'))
    }
  }
  console.log('Passed all 216 skeletal and 563 muscular descriptions, region views, and search placement.')
} finally {
  await server.close()
}
