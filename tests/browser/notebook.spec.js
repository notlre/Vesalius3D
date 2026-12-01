import { test, expect } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { env } from 'node:process'
import { partById } from '../../src/utils/parts.js'
import { mockSupabaseAuth } from './helpers/mockAuth.js'

if (env.NOTEBOOK_VIDEO === '1') test.use({ video: 'on' })

const evidenceDir = 'test-results/notebook-evidence'

const capture = async (page, name) => {
  mkdirSync(evidenceDir, { recursive: true })
  await page.screenshot({ path: `${evidenceDir}/${name}.png`, fullPage: true })
}

async function mockNotes(page) {
  await mockSupabaseAuth(page)
  const notes = []
  let sequence = 0
  let failSave = false
  const apiCalls = []
  const send = (route, status, value) => route.fulfill({
    status,
    headers: { 'Content-Type': 'application/json' },
    body: status === 204 ? '' : JSON.stringify(value),
  })
  const enrich = (references) => references.map((reference) => {
    const partId = Number(reference.part_id ?? reference.partId)
    const part = partById(reference.system, partId)
    return { system: reference.system, partId, regionId: part.region, label: part.label }
  })

  await page.route('**/rest/v1/notes**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const body = method === 'POST' ? request.postDataJSON() : {}
    apiCalls.push({ method, path: url.pathname, body })

    if (method === 'GET') {
      const idFilter = url.searchParams.get('id')
      if (idFilter?.startsWith('eq.')) {
        const id = idFilter.slice(3)
        const note = notes.find((item) => item.id === id)
        if (!note) return send(route, 404, { message: 'Note not found.' })
        return send(route, 200, {
          id: note.id,
          title: note.title,
          body: note.body,
          created_at: note.createdAt,
          updated_at: note.updatedAt,
          note_references: note.references.map(({ system, partId }) => ({ system, part_id: partId })),
        })
      }
      const summaries = [...notes]
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
        .map((note) => ({
          id: note.id,
          title: note.title,
          updated_at: note.updatedAt,
          note_references: [{ count: note.references.length }],
        }))
      return send(route, 200, summaries)
    }

    if (method === 'POST') {
      const now = new Date().toISOString()
      const note = {
        id: `00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`,
        title: body.title || 'Untitled note',
        body: body.body || '',
        references: [],
        createdAt: now,
        updatedAt: now,
      }
      notes.unshift(note)
      return send(route, 201, {
        id: note.id,
        title: note.title,
        body: note.body,
        created_at: note.createdAt,
        updated_at: note.updatedAt,
      })
    }

    if (method === 'DELETE') {
      const id = url.searchParams.get('id')?.slice(3)
      const index = notes.findIndex((item) => item.id === id)
      if (index >= 0) notes.splice(index, 1)
      return send(route, 204, null)
    }

    return send(route, 405, { message: 'Unsupported method.' })
  })

  await page.route('**/rest/v1/rpc/save_note**', async (route) => {
    const request = route.request()
    const body = request.postDataJSON()
    apiCalls.push({ method: 'PATCH', path: '/rpc/save_note', body })
    if (failSave) {
      failSave = false
      return send(route, 503, { message: 'Notebook storage is temporarily unavailable.' })
    }
    const note = notes.find((item) => item.id === body.p_note_id)
    if (!note) return send(route, 404, { message: 'Note not found.' })
    note.title = (body.p_title ?? '').trim() || 'Untitled note'
    note.body = body.p_body ?? ''
    note.references = enrich(body.p_refs ?? [])
    note.updatedAt = new Date().toISOString()
    return send(route, 200, {
      id: note.id,
      title: note.title,
      body: note.body,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
      references: note.references.map(({ system, partId }) => ({ system, partId })),
    })
  })

  return { notes, apiCalls, failNextPatch: () => { failSave = true } }
}

test('desktop notebook creates and autosaves notes, references anatomy, and supports moving and resizing', async ({ page }) => {
  const { notes, apiCalls, failNextPatch } = await mockNotes(page)
  await page.setViewportSize({ width: 1680, height: 945 })
  await page.goto('/explore?region=chest-and-upper-back')
  await expect(page.locator('[data-viewer-page]')).toBeVisible()
  await page.getByRole('button', { name: 'Body of sternum', exact: true }).click()

  const trigger = page.getByRole('button', { name: 'My notes' })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: 'Study notes' })
  await expect(dialog).toBeVisible()
  expect(await dialog.evaluate((element) => element.matches(':modal'))).toBe(false)
  await expect(page.getByRole('button', { name: 'Create note' })).toBeVisible()
  await capture(page, 'empty-desktop-1680x945')
  await page.getByRole('button', { name: 'Create note' }).click()
  await page.getByRole('textbox', { name: 'Note title' }).fill('Sternum — structure & connections')
  const bodyEditor = page.getByRole('textbox', { name: 'Note body' })
  await bodyEditor.click()
  await bodyEditor.fill('• Location: Midline bone at the anterior chest, part of the thoracic cage.\n• Structure: Three parts — manubrium, body, and xiphoid process.')
  await expect.poll(() => apiCalls.filter(({ method }) => method === 'PATCH').length).toBeGreaterThan(0)
  await expect(page.locator('.notebook-save-status')).toHaveText('Saved')
  await capture(page, 'editor-desktop-1680x945')

  failNextPatch()
  await bodyEditor.fill('A new detail that will retry after a storage error.')
  await expect(page.locator('.notebook-save-status')).toHaveText('Couldn’t save')
  await capture(page, 'save-error-desktop-1680x945')
  await page.getByRole('button', { name: 'Retry saving note' }).click()
  await expect(page.locator('.notebook-save-status')).toHaveText('Saved')

  await bodyEditor.click()
  await page.keyboard.type(' @')
  const mentionSearch = page.getByRole('combobox', { name: 'Search anatomy parts to insert' })
  await expect(mentionSearch).toBeVisible()
  await capture(page, 'reference-picker-desktop-1680x945')
  await mentionSearch.fill('clavicle')
  const clavicleOption = page.getByRole('option', { name: /Clavicle \(left\)/ })
  await expect(clavicleOption).toBeVisible()
  await clavicleOption.click()
  await expect(page.locator('.notebook-inline-reference', { hasText: 'Clavicle (left)' })).toBeVisible()
  await expect.poll(() => notes[0]?.references.length).toBe(1)
  await capture(page, 'reference-chips-desktop-1680x945')
  await page.locator('.notebook-inline-reference', { hasText: 'Clavicle (left)' }).click()
  await expect(page.getByRole('heading', { name: 'Clavicle (left)', level: 3 })).toBeVisible()

  const before = await dialog.boundingBox()
  const handle = page.getByRole('button', { name: /Move notebook/ })
  const handleBox = await handle.boundingBox()
  await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(handleBox.x + handleBox.width / 2 + 55, handleBox.y + handleBox.height / 2 + 40, { steps: 4 })
  await page.mouse.up()
  await expect.poll(async () => (await dialog.boundingBox()).x).toBeGreaterThan(before.x + 20)

  await handle.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(async () => (await dialog.boundingBox()).x).toBeGreaterThan(before.x + 35)

  const oldWidth = (await dialog.boundingBox()).width
  const resize = page.getByRole('button', { name: /Resize notebook/ })
  const resizeBox = await resize.boundingBox()
  await page.mouse.move(resizeBox.x + resizeBox.width / 2, resizeBox.y + resizeBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(resizeBox.x + resizeBox.width / 2 + 50, resizeBox.y + resizeBox.height / 2 + 40, { steps: 4 })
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
  await expect(page.getByRole('textbox', { name: 'Note title' })).toHaveValue('')
  await page.getByRole('textbox', { name: 'Note title' }).fill('Study list')
  await page.getByRole('button', { name: 'Save note now' }).click()
  await expect.poll(() => notes.length).toBe(2)
  await page.getByRole('button', { name: 'Minimize notebook' }).click()
  await expect(dialog).toHaveAttribute('data-minimized', 'true')
  await page.waitForTimeout(220)
  await capture(page, 'minimized-desktop-1680x945')
  await page.getByRole('button', { name: 'Restore notebook' }).click()
  await page.getByRole('button', { name: 'Close notebook' }).click()
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
  await trigger.click()
  await expect(page.getByRole('textbox', { name: 'Note title' })).toHaveValue('Study list')
  await page.setViewportSize({ width: 1440, height: 900 })
  await capture(page, 'editor-desktop-1440x900')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(dialog).toBeVisible()
  expect(await dialog.evaluate((element) => element.matches(':modal'))).toBe(true)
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
  await page.getByRole('button', { name: 'Close notebook' }).click()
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
  const dialog = page.getByRole('dialog', { name: 'Study notes' })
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
