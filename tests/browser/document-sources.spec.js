import { test, expect } from '@playwright/test'
import { buildChunks } from '../../api/_lib/catalog.js'
import { validateAnswer } from '../../api/_lib/prompt.js'
import { mockSupabaseAuth } from './helpers/mockAuth.js'

test.beforeEach(async ({ page }) => {
  await mockSupabaseAuth(page)
})

test('region facts merge into one internal citation alongside an external PDF', async ({ page }) => {
  const chunks = buildChunks()
  const head = chunks.find((chunk) => chunk.kind === 'region' && chunk.system === 'skeletal' && chunk.region === 'head-and-neck')
  const fact = chunks.find((chunk) => chunk.kind === 'fact' && chunk.system === head.system && chunk.region === head.region)
  const document = chunks.find((chunk) => chunk.kind === 'document')
  const result = validateAnswer({ medical: false, answer: 'Region [1]. More information [1, 3]. PDF evidence [4].', citations: [1, 3, 4], focus: 0 },
    [{ chunk: head }, { chunk: head }, { chunk: fact }, { chunk: document }])
  await page.route('**/api/chat', (route) => route.fulfill({
    contentType: 'application/x-ndjson', body: JSON.stringify({ type: 'result', value: result }) + '\n',
  }))
  await page.goto('/explore?region=head-and-neck')
  await page.getByRole('button', { name: 'Ask Vesalius', exact: true }).click()
  await page.getByRole('textbox', { name: 'Your question' }).fill('What bones is this composed of?')
  await page.getByRole('button', { name: 'Send question' }).click()
  const sources = page.getByRole('list', { name: 'Answer sources' })
  await expect(sources.getByRole('listitem')).toHaveCount(2)
  await expect(sources.getByRole('button')).toHaveText('1Head & Neck')
  await expect(sources.getByRole('link')).toHaveAttribute('href', document.source.url)
  await expect(sources.locator('a[href*="/explore"]')).toHaveCount(0)
  const tabs = page.context().pages().length
  await sources.getByRole('button').click()
  expect(page.context().pages()).toHaveLength(tabs)
  await expect(page).toHaveURL(/region=head-and-neck/)
  await expect(page.getByRole('log').locator('.chat-message-body').last()).toHaveText('Region [1]. More information [1]. PDF evidence [2].')
})

test('region changes keep the transcript but requests send only the current question and system', async ({ page }) => {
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
  await page.getByRole('button', { name: /Leg & Foot/ }).first().click()
  await input.fill('How about this?')
  await page.getByRole('button', { name: 'Send question' }).click()
  await expect.poll(() => requests.length).toBe(2)
  expect(requests[1].messages).toEqual([
    { role: 'user', content: 'What is the hyoid bone?' },
    { role: 'assistant', content: 'A test response.' },
    { role: 'user', content: 'How about this?' },
  ])
  expect(requests[1].context).toEqual({ system: 'skeletal' })
  expect(requests[1].references).toEqual([])
  expect(Object.keys(requests[1]).sort()).toEqual(['context', 'messages', 'references'])
  await expect(page.getByText('What is the hyoid bone?', { exact: true })).toBeVisible()
})

test('PDF citations open the document instead of selecting viewer anatomy', async ({ page }) => {
  const url = 'https://www.fisiokinesiterapia.biz/download/Muscle%20System.pdf#page=5'
  await page.route('**/api/chat', (route) => route.fulfill({
    contentType: 'application/x-ndjson',
    body: JSON.stringify({ type: 'result', value: {
      answer: 'Endomysium surrounds a muscle fiber. [1]', focus: null,
      sources: [{ number: 1, type: 'document', title: 'The Muscular System · PDF p. 5', url, target: null }],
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
