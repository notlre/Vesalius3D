import { test, expect } from '@playwright/test'

test('references stay visible on the sent question and clear from the next draft', async ({ page }) => {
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
  await page.getByRole('button', { name: 'Add reference' }).click()
  await page.getByRole('textbox', { name: 'Search anatomy references' }).fill('Femur')
  await page.getByRole('button', { name: /Femur.*skeletal.*Leg & Foot/ }).click()
  await expect(page.getByLabel('References for next question')).toContainText('Femur')
  await page.getByRole('textbox', { name: 'Your question' }).fill('What is its function?')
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
