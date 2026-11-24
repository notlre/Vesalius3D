import { test, expect } from '@playwright/test'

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
  const femur = page.getByRole('option', { name: /Femur \(right\).*skeletal.*Leg & Foot/ })
  await expect(femur).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(input).toHaveValue('What is ')
  await expect(page.getByLabel('References for next question')).toContainText('Femur')
  await input.fill('   ')
  await input.press('Enter')
  expect(submitted).toBeUndefined()
  await expect(page.getByLabel('References for next question')).toContainText('Femur')
  await input.fill('What is its function?')
  await page.getByRole('button', { name: 'Send question' }).click()
  await expect.poll(() => submitted).toBeTruthy()
  expect(submitted.references).toHaveLength(1)
  expect(submitted.references[0]).toMatchObject({ kind: 'part', system: 'skeletal' })
  await expect(page.getByLabel('References for next question')).toHaveCount(0)
  await expect(page.getByLabel('Question references')).toContainText('Femur')
  const privacy = page.locator('footer.chat-composer details.chat-privacy')
  await expect(privacy).toBeVisible()
  expect(await privacy.evaluate((element) => element.compareDocumentPosition(element.parentElement.querySelector('form')) & Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy()
  await expect(page.locator('.chat-pending i')).toHaveCount(3)
  finishRequest()
  await expect(page.getByText('The femur supports the thigh.', { exact: false })).toBeVisible()
  await expect(page.locator('.chat-pending i')).toHaveCount(0)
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

  await expect(page.getByText('Malformed evidence should not create viewer actions.', { exact: false })).toBeVisible()
  const sources = page.getByRole('list', { name: 'Answer sources' })
  await expect(sources.getByRole('listitem')).toHaveCount(1)
  await expect(sources).toContainText('Invalid viewer target')
  await expect(page.locator('.chat-related-results, .chat-result-groups')).toHaveCount(0)
  await expect(page.locator('#selected-part-heading, #selected-group-heading')).toHaveCount(0)
  await expect(page).toHaveURL(/system=skeletal&region=head-and-neck/)
})
