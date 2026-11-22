import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.__audioStarts = 0
    class MockAudioContext {
      constructor() {
        this.state = 'suspended'
        this.destination = {}
      }

      decodeAudioData() {
        return Promise.resolve({ duration: 0.1 })
      }

      resume() {
        this.state = 'running'
        return Promise.resolve()
      }

      createGain() {
        return { gain: { value: 1 }, connect() {} }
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
  await answer.fill('Frontal bone')
  await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBeGreaterThan(1)
  const beforePaste = await page.evaluate(() => window.__audioStarts)
  await answer.evaluate((input) => input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' })))
  await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBe(beforePaste)

  const beforeCorrect = await page.evaluate(() => window.__audioStarts)
  await page.getByRole('button', { name: 'Submit answer' }).click()
  await expect(page.locator('.learn-feedback')).toContainText('Correct.')
  await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBe(beforeCorrect + 1)

  await page.getByRole('button', { name: 'Next question' }).click()
  const nextAnswer = page.getByRole('textbox', { name: 'Name the highlighted part' })
  await nextAnswer.fill('not a part')
  const beforeIncorrect = await page.evaluate(() => window.__audioStarts)
  await page.getByRole('button', { name: 'Submit answer' }).click()
  await expect(page.locator('.learn-feedback')).toContainText('Not quite.')
  await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBe(beforeIncorrect + 1)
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
