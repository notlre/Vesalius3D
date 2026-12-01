import { test, expect } from '@playwright/test'
import { mockSupabaseAuth } from './helpers/mockAuth.js'

test.beforeEach(async ({ page }) => {
  await mockSupabaseAuth(page)
})

const viewports = [
  { name: 'phone portrait', width: 390, height: 844, layout: 'stacked' },
  { name: 'tablet landscape', width: 1024, height: 768, layout: 'viewer' },
  { name: 'desktop', width: 1440, height: 900, layout: 'viewer' },
]

for (const viewport of viewports) {
  test.describe(viewport.name, () => {
    test.use({
      viewport: { width: viewport.width, height: viewport.height },
      isMobile: viewport.name === 'phone portrait',
      hasTouch: true,
    })

    test('Learn fits the viewport and control panels scroll', async ({ page }) => {
      await page.goto('/explore?region=head-and-neck')
      await expect(page.locator('canvas')).toBeVisible()

      const canvasTouchAction = await page.locator('canvas').evaluate((canvas) => {
        for (let node = canvas; node && node !== document.body; node = node.parentElement) {
          if (getComputedStyle(node).touchAction === 'none') return 'none'
        }
        return getComputedStyle(canvas).touchAction
      })
      expect(canvasTouchAction).toBe('none')

      if (viewport.layout === 'viewer') {
        const controls = page.locator('.explore-controls')
        const metrics = await controls.evaluate((element) => ({
          clientHeight: element.clientHeight,
          scrollHeight: element.scrollHeight,
          scrollTop: element.scrollTop,
          target: (() => {
            const card = element.querySelector('.explore-card')
            const rect = card.getBoundingClientRect()
            return { x: rect.right - 5, y: rect.bottom - 5 }
          })(),
        }))

        if (metrics.scrollHeight > metrics.clientHeight) {
          await page.mouse.move(metrics.target.x, metrics.target.y)
          await page.mouse.wheel(0, 320)
          await expect.poll(() => controls.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
        }
      }

      const learnButton = page.getByRole('button', { name: 'Learn', exact: true })
      await learnButton.scrollIntoViewIfNeeded()
      if (viewport.layout === 'stacked') {
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollTop)).toBeGreaterThan(0)
      }
      await learnButton.click()

      const panel = page.locator('#learn-panel')
      await expect(panel).toBeVisible()
      await expect(panel.getByRole('heading', { name: 'Choose a mode' })).toBeVisible()

      const bounds = await panel.boundingBox()
      expect(bounds).not.toBeNull()
      expect(bounds.x).toBeGreaterThanOrEqual(0)
      expect(bounds.y).toBeGreaterThanOrEqual(0)
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width + 1)
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height + 1)

      for (const option of await panel.locator('.learn-mode-card').all()) {
        const optionBounds = await option.boundingBox()
        expect(optionBounds).not.toBeNull()
        expect(optionBounds.x).toBeGreaterThanOrEqual(bounds.x)
        expect(optionBounds.y).toBeGreaterThanOrEqual(bounds.y)
        expect(optionBounds.x + optionBounds.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1)
        expect(optionBounds.y + optionBounds.height).toBeLessThanOrEqual(bounds.y + bounds.height + 1)
      }
    })
  })
}
