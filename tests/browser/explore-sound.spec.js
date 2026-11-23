import { test, expect } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const evidenceDir = 'test-results/learn-evidence'
async function capture(page, name) {
  mkdirSync(evidenceDir, { recursive: true })
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('[data-viewer-root] [role=status]')).toHaveCSS('opacity', '0', { timeout: 30000 })
  await page.screenshot({ path: `${evidenceDir}/${name}.png` })
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.__audioStarts = 0
    class MockAudioContext {
      constructor() {
        this.state = 'suspended'
        this.destination = {}
        this.currentTime = 0
      }

      decodeAudioData() {
        return Promise.resolve({ duration: 0.1 })
      }

      resume() {
        this.state = 'running'
        return Promise.resolve()
      }

      createGain() {
        return {
          gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
          connect() {},
        }
      }

      createBufferSource() {
        return {
          buffer: null,
          playbackRate: { value: 1 },
          connect() {},
          start() { window.__audioStarts += 1 },
          stop() {},
          onended: null,
        }
      }

      createBuffer(_channels, length) {
        const samples = new Float32Array(length)
        return { getChannelData: () => samples }
      }

      createBiquadFilter() {
        return {
          type: 'lowpass',
          frequency: { setValueAtTime() {} },
          Q: { setValueAtTime() {} },
          connect() {},
        }
      }

      createOscillator() {
        return {
          type: 'sine',
          frequency: {
            setValueAtTime() {},
            exponentialRampToValueAtTime() {},
          },
          connect() {},
          start() { window.__audioStarts += 1 },
          stop() {},
          onended: null,
        }
      }
    }

    window.AudioContext = MockAudioContext
    window.webkitAudioContext = MockAudioContext
  })
})

test('Explore sound toggle persists and mutes later actions', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?system=skeletal')

  const sound = page.getByRole('checkbox', { name: 'Sound' })
  await expect(sound).toBeChecked()
  await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBe(0)

  await page.getByRole('button', { name: /Chest & Upper Back/ }).first().click()
  await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBe(1)

  await sound.uncheck()
  await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBe(2)
  await page.getByRole('button', { name: /Arm & Hand/ }).first().click()
  await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBe(2)

  await page.reload()
  const persistedSound = page.getByRole('checkbox', { name: 'Sound' })
  await expect(persistedSound).not.toBeChecked()
  await page.getByRole('button', { name: /Leg & Foot/ }).first().click()
  await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBe(0)

  await persistedSound.check()
  await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBe(1)
  await page.getByRole('button', { name: /Pelvis & Lower Back/ }).first().click()
  await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBe(2)
})

test('Name It typing is subtle and Learn answers play one result cue', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?system=skeletal&region=head-and-neck')
  await page.evaluate(() => { Math.random = () => 0.999 })

  await page.getByRole('button', { name: 'Learn', exact: true }).click()
  await page.getByRole('button', { name: /Name It/ }).click()
  const answer = page.getByRole('textbox', { name: 'Name the highlighted part' })
  await expect(answer).toBeFocused()
  await expect(answer).toHaveAttribute('placeholder', '')
  const beforeTyping = await page.evaluate(() => window.__audioStarts)
  await answer.pressSequentially('Frontal bone', { delay: 80 })
  await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBeGreaterThan(beforeTyping)
  await capture(page, 'name-it-desktop')
  const beforePaste = await page.evaluate(() => window.__audioStarts)
  await answer.evaluate((input) => input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' })))
  await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBe(beforePaste)

  const beforeCorrect = await page.evaluate(() => window.__audioStarts)
  await answer.press('Enter')
  await expect(answer).toHaveAttribute('readonly', '')
  await expect(answer).toHaveCSS('color', 'rgb(103, 210, 158)')
  await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBe(beforeCorrect + 1)

  const nextAnswer = page.getByRole('textbox', { name: 'Name the highlighted part' })
  await expect(nextAnswer).not.toHaveAttribute('readonly', '', { timeout: 1500 })
  await nextAnswer.fill('not a part')
  const beforeIncorrect = await page.evaluate(() => window.__audioStarts)
  await nextAnswer.press('Enter')
  await expect(nextAnswer).toHaveAttribute('aria-invalid', 'true')
  await expect(nextAnswer).not.toHaveValue('not a part')
  await expect(nextAnswer).toHaveCSS('color', 'rgb(255, 146, 136)')
  await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBe(beforeIncorrect + 1)
  await expect(nextAnswer).toHaveValue('', { timeout: 1500 })
  await expect(page.locator('.learn-question-segment.is-incorrect')).toHaveCount(1)
  await expect(page.locator('.learn-question-segment.is-correct')).toHaveCount(1)
})

test('Learn protects an unfinished test before opening another section', async ({ page }) => {
  await page.route('**/api/notes**', (route) => route.fulfill({ json: { notes: [], activeNote: null } }))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?system=skeletal&region=head-and-neck')

  await page.getByRole('button', { name: 'Learn', exact: true }).click()
  await page.getByRole('button', { name: /Name It/ }).click()
  const answer = page.getByRole('textbox', { name: 'Name the highlighted part' })

  await page.getByRole('button', { name: /Chest & Upper Back/ }).first().click()
  const exitDialog = page.getByRole('dialog', { name: 'Leave this test?' })
  await expect(exitDialog).toBeVisible()
  await capture(page, 'leave-test-desktop')
  await page.getByRole('button', { name: 'Continue learning' }).click()
  await expect(exitDialog).not.toBeVisible()
  await expect(answer).toBeFocused()

  await page.getByRole('button', { name: 'My notes' }).click()
  await expect(exitDialog).toBeVisible()
  await page.getByRole('button', { name: 'Leave test' }).click()
  await expect(page.getByLabel('Learn session')).not.toBeVisible()
  await expect(page.locator('#my-notes-dialog')).toBeVisible()
})

test('mobile Name It keeps Enter submission and test protection available', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore?system=skeletal&region=head-and-neck')
  await page.getByRole('button', { name: 'Learn', exact: true }).click()
  await page.getByRole('button', { name: /Name It/ }).click()
  const answer = page.getByRole('textbox', { name: 'Name the highlighted part' })
  await answer.fill('Tibia')
  await capture(page, 'name-it-mobile')
  await page.getByRole('button', { name: 'My notes' }).click()
  await capture(page, 'leave-test-mobile')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Leave this test?' })).not.toBeVisible()
  await expect(answer).toHaveValue('Tibia')
})

test('mobile Explore keeps sound controls available', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await page.goto('/explore?system=skeletal&region=head-and-neck')

  const sound = page.getByRole('checkbox', { name: 'Sound' })
  await expect(sound).toBeVisible()
  await expect(sound).toBeChecked()
  await page.getByRole('switch', { name: 'Muscular model' }).click()
  await expect(page.getByRole('switch', { name: 'Muscular model' })).toBeChecked()
  await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBeGreaterThan(0)
})
