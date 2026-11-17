import { test, expect } from '@playwright/test'

test('region changes keep the transcript but exclude stale selection history', async ({ page }) => {
  const requests = []
  await page.route('**/api/chat', (route) => {
    requests.push(route.request().postDataJSON())
    return route.fulfill({ contentType: 'application/x-ndjson', body: JSON.stringify({ type: 'result', value: {
      answer: 'A test response.', sources: [], focus: null,
    } }) + '\n' })
  })
  await page.goto('/explore?region=head-and-neck')
  await page.getByRole('button', { name: 'Ask Vesalius', exact: true }).click()
  const input = page.getByRole('textbox', { name: 'Your question' })
  await input.fill('What is the hyoid bone?')
  await page.getByRole('button', { name: 'Send question' }).click()
  await expect(page.getByRole('log').getByText('A test response.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Leg & Foot', exact: true }).click()
  await input.fill('How about this?')
  await page.getByRole('button', { name: 'Send question' }).click()
  await expect.poll(() => requests.length).toBe(2)
  expect(requests[1].messages).toEqual([{ role: 'user', content: 'How about this?' }])
  expect(requests[1].context.region).not.toBe('head-and-neck')
  await expect(page.getByText('What is the hyoid bone?', { exact: true })).toBeVisible()
})

test('PDF citations open the document instead of selecting viewer anatomy', async ({ page }) => {
  const url = 'https://www.fisiokinesiterapia.biz/download/Muscle%20System.pdf#page=5'
  await page.route('**/api/chat', (route) => route.fulfill({
    contentType: 'application/x-ndjson',
    body: JSON.stringify({ type: 'result', value: {
      answer: 'Endomysium surrounds a muscle fiber. [1]', focus: null,
      sources: [{ number: 1, title: 'The Muscular System · PDF p. 5', url, target: null }],
    } }) + '\n',
  }))
  await page.goto('/explore')
  await page.getByRole('button', { name: 'Open panel', exact: true }).click()
  await page.getByRole('button', { name: 'Ask Vesalius', exact: true }).click()
  await page.getByRole('textbox', { name: 'Your question' }).fill('What is endomysium?')
  await page.getByRole('button', { name: 'Send question' }).click()
  const citation = page.getByRole('link', { name: 'Open source 1, The Muscular System · PDF p. 5' })
  await expect(citation).toHaveAttribute('href', url)
  await expect(citation).toHaveAttribute('target', '_blank')
  await expect(page.getByRole('list', { name: 'Answer sources' }).getByRole('link')).toHaveAttribute('href', url)
  await expect(page.getByRole('button', { name: 'Show again in viewer' })).toHaveCount(0)
})
