import { test, expect } from '@playwright/test'
import { mockSupabaseAuth } from './helpers/mockAuth.js'

test.beforeEach(async ({ page }) => {
  await mockSupabaseAuth(page)
})

const devices = [
  { name: 'small-phone', width: 375, height: 667 },
  { name: 'large-phone', width: 430, height: 932 },
  { name: 'ipad-mini', width: 768, height: 1024 },
  { name: 'compact-tablet', width: 600, height: 800 },
  { name: 'tablet', width: 1024, height: 1366 },
]

for (const device of devices) {
  test.describe(device.name, () => {
    test.use({ viewport: { width: device.width, height: device.height }, isMobile: true, hasTouch: true })
    test('reflows on rotation and preserves the selected anatomy and chat', async ({ page }, info) => {
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      const portrait = { width: device.width, height: device.height }
      const landscape = { width: device.height, height: device.width }
      const fits = async () => expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
      const capture = name => page.screenshot({ path: info.outputPath(name + '.png'), animations: 'disabled' })

      for (const [route, name] of [['/', 'home'], ['/choose-model', 'models'], ['/about', 'about']]) {
        await page.setViewportSize(portrait)
        await page.goto(route)
        await page.evaluate(() => document.fonts.ready)
        await fits()
        await page.setViewportSize(landscape)
        await fits()
        if (landscape.height < 600) {
          await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible()
          await page.getByRole('button', { name: 'Open menu' }).click()
          await expect(page.locator('#mobile-menu')).toBeVisible()
          await page.getByRole('button', { name: 'Close menu' }).click()
        }
        if (route === '/choose-model') {
          const figure = page.locator('.model-choice-figure').first()
          expect((await figure.boundingBox()).width).toBeGreaterThan(80)
        }
        await page.evaluate(() => window.scrollTo(0, 0))
        await capture(name + '-landscape')
        await page.setViewportSize(portrait)
        await fits()
      }

      await page.goto('/explore?region=head-and-neck')
      await expect(page.locator('[data-viewer-root] [role=status]')).toHaveCSS('opacity', '0', { timeout: 30000 })
      await page.getByRole('button', { name: 'Frontal bone', exact: true }).click()
      await expect(page.locator('#selected-part-heading')).toHaveText('Frontal bone')
      await expect(page.locator('canvas')).toBeVisible()
      await page.setViewportSize(landscape)
      await fits()
      await expect(page.locator('#selected-part-heading')).toHaveText('Frontal bone')
      // Landscape tablets share the desktop plane; phones retain a scrolling page.
      expect(await page.locator('canvas').evaluate(canvas => {
        for (let node = canvas; node; node = node.parentElement) {
          if (getComputedStyle(node).position === 'fixed') return true
        }
        return false
      })).toBe(landscape.height >= 600)
      if (landscape.height < 600) {
        const controls = await page.locator('.explore-controls').boundingBox()
        const viewer = await page.locator('[data-viewer-root]').boundingBox()
        expect(viewer.x).toBeGreaterThan(controls.x + controls.width)
      }
      if (landscape.height >= 600) {
        const controls = await page.locator('.explore-controls').boundingBox()
        const viewer = await page.locator('[data-viewer-root]').boundingBox()
        const panel = await page.locator('[data-explore-panel]').boundingBox()
        expect(controls.x + controls.width).toBeLessThanOrEqual(viewer.x)
        expect(panel.x).toBeGreaterThan(viewer.x)
        expect(panel.y + panel.height).toBeLessThanOrEqual(landscape.height)
        expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(landscape.height + 1)
      }
      await page.locator('[data-viewer-root]').scrollIntoViewIfNeeded()
      await capture('viewer-landscape')
      await page.getByRole('button', { name: 'Ask Vesalius' }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await expect(page.locator('textarea')).toBeFocused()
      await expect(page.getByRole('dialog')).toHaveCSS('transform', 'none')
      const dialog = await page.getByRole('dialog').boundingBox()
      expect(dialog.x).toBeGreaterThanOrEqual(0)
      expect(dialog.x + dialog.width).toBeLessThanOrEqual(landscape.width)
      expect(dialog.y).toBeGreaterThanOrEqual(0)
      expect(dialog.y + dialog.height).toBeLessThanOrEqual(landscape.height)
      await capture('chat-landscape')
      await page.setViewportSize(portrait)
      await expect(page.getByRole('dialog')).toBeVisible()
      await fits()
      await page.locator('.chat-icon-button').click()
      await expect(page.locator('#selected-part-heading')).toHaveText('Frontal bone')
      await expect(page.locator('.ask-vesalius-trigger')).toBeFocused()
      expect(errors).toEqual([])
    })
  })
}

test('wide desktop retains the full-page viewer', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore')
  await expect(page.locator('canvas')).toBeVisible()
  expect(await page.locator('canvas').evaluate(canvas => {
    for (let node = canvas; node; node = node.parentElement) {
      if (getComputedStyle(node).position === 'fixed') return true
    }
    return false
  })).toBe(true)
  await page.getByRole('button', { name: 'Open panel', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'The skeletal system' })).toBeVisible()
})
