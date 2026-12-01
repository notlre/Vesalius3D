import { test, expect } from '@playwright/test'
import index from '../../src/data/parts.index.json' with { type: 'json' }
import { partById } from '../../src/utils/parts.js'
import { mockSupabaseAuth } from './helpers/mockAuth.js'

test.beforeEach(async ({ page }) => {
  await mockSupabaseAuth(page)
})

const femur = index.skeletal.find(({ structure, side }) => structure === 'Femur' && side === 'right')
const femurLabel = partById('skeletal', femur.id).label
const retryStatus = 'The AI service is busy. Trying once more…'

test('typing @ searches anatomy references and keeps the sent reference on its question', async ({ page }) => {
  let submitted
  let finishRequest
  await page.route('**/api/chat', async (route) => {
    submitted = route.request().postDataJSON()
    await new Promise((resolve) => { finishRequest = resolve })
    await route.fulfill({ contentType: 'application/x-ndjson', body: JSON.stringify({
      type: 'result', value: { answer: 'The femur supports the thigh. [1]', sources: [], focus: null },
    }) + '\n' })
  })
  await page.goto('/explore?region=head-and-neck')
  await page.getByRole('button', { name: 'Ask Vesalius', exact: true }).click()
  const input = page.getByRole('textbox', { name: 'Your question' })
  await input.fill('What is @')
  const search = page.getByRole('combobox', { name: 'Search anatomy references' })
  await search.fill('Femur')
  await expect(page.locator('.chat-reference-categories')).toHaveCount(0)
  await expect(page.getByLabel('References for next question')).toHaveCount(0)
  const femur = page.getByRole('option', { name: /Femur \(right\).*skeletal.*Leg & Foot/ })
  await expect(femur).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(input).toHaveValue(`What is ${femurLabel} `)
  await expect(page.locator('.chat-reference-status')).toHaveCount(0)
  await expect(page.getByLabel('References for next question')).toContainText('Femur')
  await input.fill('   ')
  await input.press('Enter')
  expect(submitted).toBeUndefined()
  await expect(page.getByLabel('References for next question')).toContainText('Femur')
  await input.fill('What is its function?')
  await page.getByRole('button', { name: 'Send question' }).click()
  await expect.poll(() => submitted).toBeTruthy()
  expect(submitted.messages).toEqual([{ role: 'user', content: 'What is its function?' }])
  expect(submitted.context).toEqual({ system: 'skeletal' })
  expect(submitted.references).toHaveLength(1)
  expect(submitted.references[0]).toMatchObject({ kind: 'part', system: 'skeletal' })
  await expect(page.getByLabel('References for next question')).toHaveCount(0)
  await expect(page.getByLabel('Question references')).toContainText('Femur')
  const privacy = page.locator('footer.chat-composer details.chat-privacy')
  await expect(privacy).toBeVisible()
  expect(await privacy.evaluate((element) => element.compareDocumentPosition(element.parentElement.querySelector('form')) & Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy()
  await expect(page.locator('.chat-pending i')).toHaveCount(3)
  finishRequest()
  await expect(page.getByRole('log').getByText('The femur supports the thigh.', { exact: false })).toBeVisible()
  await expect(page.locator('.chat-pending i')).toHaveCount(0)
})

test('the unified picker prioritizes current anatomy and searches every reference type', async ({ page }) => {
  await page.addInitScript((chatFocus) => {
    window.history.replaceState({ usr: { chatFocus } }, '', window.location.href)
  }, { system: 'skeletal', region: femur.region, partId: femur.id })
  await page.goto(`/explore?system=skeletal&region=${femur.region}`)
  await page.getByRole('button', { name: 'Ask Vesalius', exact: true }).click()
  const input = page.getByRole('textbox', { name: 'Your question' })
  await input.fill('@')
  const search = page.getByRole('combobox', { name: 'Search anatomy references' })
  const options = page.getByRole('option')
  await expect(options.nth(0)).toContainText(femurLabel)
  await expect(options.nth(1)).toContainText('Leg & Foot · skeletal')
  await expect(options.nth(2)).toContainText('Skeletal model')
  await expect(page.getByLabel('References for next question')).toHaveCount(0)

  await search.fill('Muscular model')
  await expect(options).toHaveCount(1)
  await expect(options.first()).toContainText('Muscular model')
  await search.fill('Head & Neck · muscular')
  await expect(options.first()).toContainText('Head & Neck · muscular')
  await search.fill('Soleus')
  await expect(options.first()).toContainText('Soleus')
  await expect(page.locator('.chat-reference-categories')).toHaveCount(0)
})

test('a provider retry status stays transient and clears on result or stop', async ({ page }) => {
  await page.addInitScript((status) => {
    const nativeFetch = window.fetch.bind(window)
    window.fetch = (resource, options = {}) => {
      const url = typeof resource === 'string' ? resource : resource.url
      if (!url.endsWith('/api/chat')) return nativeFetch(resource, options)
      const encoder = new TextEncoder()
      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(`${JSON.stringify({ type: 'status', value: status })}\n`))
          window.finishMockChat = () => {
            controller.enqueue(encoder.encode(`${JSON.stringify({ type: 'result', value: {
              answer: 'The mocked answer.', sources: [], focus: null,
            } })}\n`))
            controller.close()
          }
          window.failMockChat = () => {
            controller.enqueue(encoder.encode(`${JSON.stringify({ type: 'error', value: 'Retry failed.' })}\n`))
            controller.close()
          }
          options.signal?.addEventListener('abort', () => controller.error(new DOMException('Aborted', 'AbortError')), { once: true })
        },
      })
      return Promise.resolve(new Response(body, { headers: { 'Content-Type': 'application/x-ndjson' } }))
    }
  }, retryStatus)
  await page.goto('/explore?region=head-and-neck')
  await page.getByRole('button', { name: 'Ask Vesalius', exact: true }).click()
  const input = page.getByRole('textbox', { name: 'Your question' })
  const send = page.getByRole('button', { name: 'Send question' })
  await input.fill('First question')
  await send.click()
  await expect(page.locator('.chat-retry-status')).toHaveText(retryStatus)
  await expect(page.locator('.chat-pending i')).toHaveCount(3)
  await page.evaluate(() => window.finishMockChat())
  await expect(page.getByRole('log').getByText('The mocked answer.', { exact: true })).toBeVisible()
  await expect(page.locator('.chat-retry-status')).toHaveCount(0)

  await input.fill('Second question')
  await send.click()
  await expect(page.locator('.chat-retry-status')).toHaveText(retryStatus)
  await page.getByRole('button', { name: 'Stop answer' }).click()
  await expect(page.locator('.chat-retry-status')).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveText('Answer stopped.')

  await input.fill('Third question')
  await send.click()
  await expect(page.locator('.chat-retry-status')).toHaveText(retryStatus)
  await page.evaluate(() => window.failMockChat())
  await expect(page.locator('.chat-retry-status')).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveText('Retry failed.')
})

test('cancelling the @ picker restores the draft caret', async ({ page }) => {
  await page.goto('/explore?region=head-and-neck')
  await page.getByRole('button', { name: 'Ask Vesalius', exact: true }).click()
  const input = page.getByRole('textbox', { name: 'Your question' })
  await input.fill('Compare the femur')
  await input.evaluate((element) => element.setSelectionRange(8, 8))
  await page.keyboard.insertText('@')
  await expect(page.getByRole('combobox', { name: 'Search anatomy references' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(input).toBeFocused()
  await expect(input).toHaveValue('Compare @the femur')
  expect(await input.evaluate((element) => element.selectionStart)).toBe(9)
})

test('the @ picker and five-reference cap work in a short mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 640 })
  await page.goto('/explore?region=head-and-neck')
  await page.getByRole('button', { name: 'Ask Vesalius', exact: true }).click()
  const input = page.getByRole('textbox', { name: 'Your question' })
  const references = page.getByLabel('References for next question')

  for (let count = 1; count <= 5; count += 1) {
    await input.fill('@')
    await expect(page.getByRole('combobox', { name: 'Search anatomy references' })).toBeFocused()
    await page.getByRole('option').first().click()
    await expect(references.locator('.chat-reference-chip')).toHaveCount(count)
  }

  await input.fill('@')
  await expect(page.locator('.chat-reference-limit')).toBeVisible()
  await expect(page.getByRole('option').first()).toBeDisabled()
  await expect(page.getByText('Type @ to reference anatomy.')).toBeVisible()
})

test('a failed send keeps references on the submitted question without restoring the draft', async ({ page }) => {
  let submitted
  await page.route('**/api/chat', async (route) => {
    submitted = route.request().postDataJSON()
    await route.fulfill({
      contentType: 'application/x-ndjson',
      body: `${JSON.stringify({ type: 'error', value: 'Mock failure.' })}\n`,
    })
  })
  await page.goto('/explore?region=head-and-neck')
  await page.getByRole('button', { name: 'Ask Vesalius', exact: true }).click()
  const input = page.getByRole('textbox', { name: 'Your question' })
  await input.fill('What is @')
  await page.getByRole('combobox', { name: 'Search anatomy references' }).fill('Femur')
  await page.getByRole('option', { name: /Femur \(right\).*skeletal.*Leg & Foot/ }).click()
  await input.fill('What is its function?')
  await page.getByRole('button', { name: 'Send question' }).click()

  await expect.poll(() => submitted).toBeTruthy()
  expect(submitted.references).toHaveLength(1)
  await expect(page.getByRole('alert')).toHaveText('Mock failure.')
  await expect(page.getByLabel('References for next question')).toHaveCount(0)
  await expect(page.getByLabel('Question references')).toContainText('Femur (right)')
})

test('malformed sources and related targets are discarded without rendering or navigation errors', async ({ page }) => {
  await page.route('**/api/chat', (route) => route.fulfill({
    contentType: 'application/x-ndjson',
    body: `${JSON.stringify({ type: 'result', value: {
      answer: 'Malformed evidence should not create viewer actions. [1] [2]',
      focus: { system: 'skeletal', region: 'leg-and-foot', partId: 99999 },
      sources: [null,
        { number: 1, type: 'website', title: 'Invalid viewer target', url: '/explore', target: { system: 'skeletal', region: 'head-and-neck', partId: 99999 } },
        { number: 2, type: 'document', title: 'Unsafe document', url: 'javascript:alert(1)' },
      ],
      related: [null,
        { target: { system: 'skeletal', region: 'leg-and-foot', partId: 99999 }, label: 'Fake target', relation: 'attachment', sourceNumbers: [1] },
        { target: { system: 'skeletal', region: 'leg-and-foot', partId: 168 }, label: 'Wrong label', relation: 'attachment', sourceNumbers: [1] },
        { target: { system: 'skeletal', region: 'leg-and-foot', partId: 168 }, label: 'Femur (left)', relation: 'attachment', sourceNumbers: [1, 2] },
      ],
    } })}\n`,
  }))
  await page.goto('/explore?system=skeletal&region=head-and-neck')
  await page.getByRole('button', { name: 'Ask Vesalius', exact: true }).click()
  await page.getByRole('textbox', { name: 'Your question' }).fill('Show the supported attachments')
  await page.getByRole('button', { name: 'Send question' }).click()

  await expect(page.getByRole('log').getByText('Malformed evidence should not create viewer actions.', { exact: false })).toBeVisible()
  const sources = page.getByRole('list', { name: 'Answer sources' })
  await expect(sources.getByRole('listitem')).toHaveCount(1)
  await expect(sources).toContainText('Invalid viewer target')
  await expect(page.locator('.chat-related-results, .chat-result-groups')).toHaveCount(0)
  await expect(page.locator('#selected-part-heading, #selected-group-heading')).toHaveCount(0)
  await expect(page).toHaveURL(/system=skeletal&region=head-and-neck/)
})
