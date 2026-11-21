import { test, expect } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { env } from 'node:process'
import { partById } from '../../src/utils/parts.js'

if (env.NOTEBOOK_VIDEO === '1') test.use({ video: 'on' })

const evidenceDir = 'test-results/notebook-evidence'

const capture = async (page, name) => {
  mkdirSync(evidenceDir, { recursive: true })
  await page.screenshot({ path: `${evidenceDir}/${name}.png`, fullPage: true })
}

async function mockNotes(page) {
  const notes = []
  let sequence = 0
  let failPatch = false
  const apiCalls = []
  await page.route('**/api/notes**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const path = url.pathname
    const body = ['POST', 'PATCH'].includes(method) ? request.postDataJSON() : {}
    apiCalls.push({ method, path, body })
    const summary = (note) => ({ id: note.id, title: note.title, updatedAt: note.updatedAt, referenceCount: note.references.length })
    const enrich = (references) => references.map((reference) => {
      const part = partById(reference.system, reference.partId)
      return { ...reference, regionId: part.region, label: part.label }
    })
    const send = (status, value, headers = {}) => route.fulfill({
      status,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: status === 204 ? '' : JSON.stringify(value),
    })

    if (path === '/api/notes' && method === 'GET') return send(200, { notes: notes.map(summary).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)) })
    if (path === '/api/notes' && method === 'POST') {
      const now = new Date().toISOString()
      const note = { id: `note-${++sequence}`, title: body.title || 'Untitled note', body: body.body || '', references: enrich(body.references || []), createdAt: now, updatedAt: now }
      notes.unshift(note)
      return send(201, note, { Location: `/api/notes/${note.id}` })
    }
    const id = path.split('/').at(-1)
    const note = notes.find((item) => item.id === id)
    if (!note) return send(404, { error: 'Note not found.' })
    if (method === 'GET') return send(200, note)
    if (method === 'PATCH') {
      if (failPatch) {
        failPatch = false
        return send(503, { error: 'Notebook storage is temporarily unavailable.' })
      }
      if ('title' in body) note.title = body.title.trim() || 'Untitled note'
      if ('body' in body) note.body = body.body
      if ('references' in body) note.references = enrich(body.references)
      note.updatedAt = new Date().toISOString()
      return send(200, note)
    }
    if (method === 'DELETE') {
      notes.splice(notes.indexOf(note), 1)
      return send(204, null)
    }
    return send(405, { error: 'Unsupported method.' })
  })
  return { notes, apiCalls, failNextPatch: () => { failPatch = true } }
}

test('desktop notebook creates and autosaves notes, references anatomy, and supports moving and resizing', async ({ page }) => {
  const { notes, apiCalls, failNextPatch } = await mockNotes(page)
  await page.setViewportSize({ width: 1680, height: 945 })
  await page.goto('/explore?region=chest-and-upper-back')
  await expect(page.locator('[data-viewer-page]')).toBeVisible()
  await page.getByRole('button', { name: 'Body of sternum', exact: true }).click()

  const trigger = page.getByRole('button', { name: 'My notes' })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: 'My notes' })
  await expect(dialog).toBeVisible()
  expect(await dialog.evaluate((element) => element.matches(':modal'))).toBe(false)
  await expect(page.getByRole('button', { name: 'Create note' })).toBeVisible()
  await capture(page, 'empty-desktop-1680x945')
  await page.getByRole('button', { name: 'Create note' }).click()
  await page.getByRole('textbox', { name: 'Note title' }).fill('Sternum — structure & connections')
  await page.getByRole('textbox', { name: 'Note body' }).fill('• Location: Midline bone at the anterior chest, part of the thoracic cage.\n• Structure: Three parts — manubrium, body, and xiphoid process.\n• Key connections:\n  – Receives costal cartilages of ribs 2–7.\n  – Articulates with the clavicles at the manubrium.\n• Function: Anchors the rib cage and protects thoracic organs.')
  await expect.poll(() => apiCalls.filter(({ method }) => method === 'PATCH').length).toBeGreaterThan(0)
  await expect(page.locator('.notebook-save-status')).toHaveText('Saved')
  await capture(page, 'editor-desktop-1680x945')

  failNextPatch()
  await page.getByRole('textbox', { name: 'Note body' }).fill('A new detail that will retry after a storage error.')
  await expect(page.locator('.notebook-save-status')).toHaveText('Couldn’t save')
  await capture(page, 'save-error-desktop-1680x945')
  await page.getByRole('button', { name: 'Retry saving note' }).click()
  await expect(page.locator('.notebook-save-status')).toHaveText('Saved')

  await page.getByRole('button', { name: 'Reference part' }).click()
  await capture(page, 'reference-picker-desktop-1680x945')
  await page.getByRole('button', { name: 'Add current part: Body of sternum' }).click()
  await page.getByRole('button', { name: 'Close part picker' }).click()
  await expect(page.locator('.notebook-reference-focus')).toHaveText('Body of sternum')
  await expect.poll(() => notes[0]?.references.length).toBe(1)

  await page.getByRole('button', { name: 'Reference part' }).click()
  await page.getByRole('searchbox', { name: 'Search parts' }).fill('clavicle')
  const clavicleResult = page.locator('.notebook-part-results').getByRole('button', { name: 'Clavicle (left)', exact: true })
  await expect(clavicleResult).toBeVisible()
  await clavicleResult.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Close part picker' }).click()
  await expect.poll(() => notes[0]?.references.length).toBe(2)
  await capture(page, 'reference-chips-desktop-1680x945')
  await page.locator('.notebook-reference-focus').filter({ hasText: 'Clavicle (left)' }).click()
  await expect(page.getByRole('heading', { name: 'Clavicle (left)', level: 3 })).toBeVisible()
  await page.getByRole('button', { name: 'Remove Clavicle (left)' }).click()
  await expect.poll(() => notes[0]?.references.length).toBe(1)
  await page.locator('.notebook-reference-focus').filter({ hasText: 'Body of sternum' }).click()

  const before = await dialog.boundingBox()
  const handle = page.getByRole('group', { name: /Move notebook/ })
  const handleBox = await handle.boundingBox()
  await page.mouse.move(handleBox.x + 60, handleBox.y + 35)
  await page.mouse.down()
  await page.mouse.move(handleBox.x + 115, handleBox.y + 75, { steps: 4 })
  await page.mouse.up()
  await expect.poll(async () => (await dialog.boundingBox()).x).toBeGreaterThan(before.x + 20)

  await handle.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(async () => (await dialog.boundingBox()).x).toBeGreaterThan(before.x + 35)

  const oldWidth = (await dialog.boundingBox()).width
  const resize = page.getByRole('button', { name: /Resize notebook/ })
  const resizeBox = await resize.boundingBox()
  await page.mouse.move(resizeBox.x + 20, resizeBox.y + 20)
  await page.mouse.down()
  await page.mouse.move(resizeBox.x + 70, resizeBox.y + 60, { steps: 4 })
  await page.mouse.up()
  await expect.poll(async () => (await dialog.boundingBox()).width).toBeGreaterThan(oldWidth + 20)
  const pointerWidth = (await dialog.boundingBox()).width
  await resize.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(async () => (await dialog.boundingBox()).width).toBeGreaterThan(pointerWidth)

  await page.getByRole('button', { name: 'All notes' }).click()
  await expect(page.getByRole('heading', { name: 'All notes' })).toBeVisible()
  await capture(page, 'note-list-desktop-1680x945')
  await page.locator('.notebook-note-list').getByRole('button', { name: 'New note' }).click()
  await expect(page.getByRole('textbox', { name: 'Note title' })).toHaveValue('Untitled note')
  await page.getByRole('textbox', { name: 'Note title' }).fill('Study list')
  await page.getByRole('button', { name: 'Save note now' }).click()
  await expect.poll(() => notes.length).toBe(2)
  await page.getByRole('button', { name: 'Minimize notebook' }).click()
  await expect(dialog).toHaveAttribute('data-minimized', 'true')
  await page.waitForTimeout(220)
  await capture(page, 'minimized-desktop-1680x945')
  await page.getByRole('button', { name: 'Restore notebook' }).click()
  await page.getByRole('button', { name: 'Close My notes' }).click()
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
  await trigger.click()
  await expect(page.getByRole('textbox', { name: 'Note title' })).toHaveValue('Study list')
  await page.setViewportSize({ width: 1440, height: 900 })
  await capture(page, 'editor-desktop-1440x900')
  await page.setViewportSize({ width: 820, height: 1180 })
  await expect(dialog).toBeVisible()
  expect(await dialog.evaluate((element) => element.matches(':modal'))).toBe(true)
  await page.waitForTimeout(250)
  await capture(page, 'editor-tablet-820x1180')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(250)
  await capture(page, 'editor-mobile-390x844')
  const mobileBox = await dialog.boundingBox()
  expect(mobileBox.x).toBe(12)
  expect(mobileBox.y).toBe(12)
  expect(mobileBox.width).toBe(366)
  expect(mobileBox.height).toBe(820)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const reducedMotionStyle = await dialog.locator('.notebook-surface').evaluate((element) => {
    const style = getComputedStyle(element)
    return { transform: style.transform, duration: style.transitionDuration }
  })
  expect(reducedMotionStyle.transform).toBe('none')
  expect(reducedMotionStyle.duration.split(',').every((duration) => Number.parseFloat(duration) <= 0.001)).toBe(true)
  await page.getByRole('button', { name: 'Close My notes' }).click()
  await expect(dialog).toBeHidden()
})

test('mobile notebook is a full-screen modal and closes with Escape after saving', async ({ page }) => {
  const { apiCalls } = await mockNotes(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore?region=head-and-neck')
  await page.getByRole('button', { name: 'Frontal bone', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Frontal bone', level: 3 })).toBeVisible()
  const trigger = page.getByRole('button', { name: 'My notes' })
  await trigger.scrollIntoViewIfNeeded()
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: 'My notes' })
  await expect(dialog).toBeVisible()
  expect(await dialog.evaluate((element) => element.matches(':modal'))).toBe(true)
  await expect(page.locator('.notebook-resize-handle')).toHaveCount(0)
  const box = await dialog.boundingBox()
  expect(box.x).toBe(12)
  expect(box.y).toBe(12)
  expect(box.width).toBe(366)
  expect(box.height).toBe(820)

  await page.getByRole('button', { name: 'Create note' }).click()
  await page.getByRole('textbox', { name: 'Note body' }).fill('A mobile note.')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Frontal bone', level: 3 })).toBeVisible()
  expect(apiCalls.some(({ method }) => method === 'PATCH')).toBe(true)
})
