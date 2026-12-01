import { test, expect } from '@playwright/test'
import index from '../../src/data/parts.index.json' with { type: 'json' }
import { partById } from '../../src/utils/parts.js'
import { mockSupabaseAuth } from './helpers/mockAuth.js'

test.beforeEach(async ({ page }) => {
  await mockSupabaseAuth(page)
})

const region = 'chest-and-upper-back'
const regionParts = index.muscular.filter((part) => part.region === region).slice(0, 12)
const group = { system: 'muscular', region, partIds: regionParts.slice(0, 2).map(({ id }) => id) }
const initialPart = regionParts.find(({ id }) => !group.partIds.includes(id))
const maxGroup = { ...group, partIds: regionParts.map(({ id }) => id) }
const fasciaPart = index.muscular.find((part) => part.kind === 'fascia')
const fasciaCompanion = index.muscular.find((part) => part.region === fasciaPart.region && part.kind !== 'fascia')
const fasciaGroup = { system: 'muscular', region: fasciaPart.region, partIds: [fasciaPart.id, fasciaCompanion.id] }
const wrongRegionPart = index.muscular.find((part) => part.region !== region)
const invalidGroup = { ...group, partIds: [regionParts[0].id, wrongRegionPart.id] }

function groupResult() {
  const sources = group.partIds.map((partId, index) => ({
    number: index + 1,
    type: 'website',
    title: `Vesalius3D · ${partById(group.system, partId).label}`,
    url: '/explore',
    target: { system: group.system, region: group.region, partId },
  }))
  return {
    answer: 'These structures belong to the supported group. [1] [2]',
    sources,
    related: sources.map((source) => ({
      target: source.target,
      label: partById(group.system, source.target.partId).label,
      relation: 'attachment',
      sourceNumbers: [source.number],
    })),
    focus: null,
    focusGroup: group,
  }
}

async function openWithGroup(page, state = group) {
  await page.addInitScript((chatFocusGroup) => {
    if (window.sessionStorage.getItem('__seeded_group')) return
    window.sessionStorage.setItem('__seeded_group', '1')
    window.history.replaceState({ usr: { chatFocusGroup } }, '', window.location.href)
  }, state)
  await page.goto(`/explore?system=${state.system}&region=${state.region}`)
}

async function returnMockGroup(route) {
  await route.fulfill({
    contentType: 'application/x-ndjson',
    body: `${JSON.stringify({ type: 'result', value: groupResult() })}\n`,
  })
}

test('a cited chat group frames its region and appears in the viewer', async ({ page }) => {
  await page.route('**/api/chat', returnMockGroup)
  await page.goto('/explore?system=skeletal&region=head-and-neck')
  await page.getByRole('button', { name: 'Ask Vesalius', exact: true }).click()
  await page.getByRole('textbox', { name: 'Your question' }).fill('Show these structures')
  await page.getByRole('button', { name: 'Send question' }).click()

  await expect(page).toHaveURL(/system=muscular&region=chest-and-upper-back/)
  await expect(page.locator('.chat-context')).toContainText('2 related structures')
  await page.getByRole('button', { name: 'Close chat and return to anatomy' }).click()
  await expect(page.getByRole('heading', { name: '2 related structures' })).toBeVisible()
  await expect(page.locator('#selected-part-heading')).toHaveCount(0)
})

test('a same-region chat group persists when navigating away and back', async ({ page }) => {
  await page.route('**/api/chat', returnMockGroup)
  await page.goto(`/explore?system=${group.system}&region=${group.region}`)
  await page.getByRole('button', { name: 'Ask Vesalius', exact: true }).click()
  await page.getByRole('textbox', { name: 'Your question' }).fill('Show these structures')
  await page.getByRole('button', { name: 'Send question' }).click()
  await expect(page.locator('.chat-context')).toContainText('2 related structures')
  await page.getByRole('button', { name: 'Close chat and return to anatomy' }).click()

  await page.getByRole('button', { name: /Arm & Hand/ }).first().click()
  await expect(page).toHaveURL(/region=arm-and-hand/)
  await page.goBack()
  await expect(page.getByRole('heading', { name: '2 related structures' })).toBeVisible()
})

test('applying a same-region group clears part focus and focusing a result preserves chat results', async ({ page }) => {
  await page.route('**/api/chat', returnMockGroup)
  await page.addInitScript((chatFocus) => {
    window.history.replaceState({ usr: { chatFocus } }, '', window.location.href)
  }, { system: group.system, region: group.region, partId: initialPart.id })
  const initialLabel = partById(group.system, initialPart.id).label
  await page.goto(`/explore?system=${group.system}&region=${group.region}`)
  await expect(page.locator('#selected-part-heading')).toContainText(initialLabel)
  await page.getByRole('button', { name: 'Ask Vesalius', exact: true }).click()
  await page.getByRole('textbox', { name: 'Your question' }).fill('Show these structures')
  await page.getByRole('button', { name: 'Send question' }).click()

  await expect(page.locator('.chat-context')).toContainText('2 related structures')
  await expect(page.locator('.chat-related-results')).toBeVisible()
  const focusedResult = partById(group.system, group.partIds[0])
  await page.getByRole('button', { name: `Show ${focusedResult.label} in viewer` }).click()
  await expect(page.locator('.chat-context')).toContainText(focusedResult.label)
  await expect(page.locator('.chat-related-results')).toContainText(focusedResult.label)
  await page.getByRole('button', { name: 'Close chat and return to anatomy' }).click()
  await expect(page.locator('#selected-group-heading')).toHaveCount(0)
  await expect(page.locator('#selected-part-heading')).toContainText(focusedResult.label)
})

test('invalid cross-region groups are ignored', async ({ page }) => {
  await openWithGroup(page, invalidGroup)
  await expect(page.locator('#selected-group-heading')).toHaveCount(0)
})

test('the viewer displays all twelve members of a valid group', async ({ page }) => {
  await openWithGroup(page, maxGroup)
  await expect(page.getByRole('heading', { name: '12 related structures' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Focus .* individually$/ })).toHaveCount(12)
})

test('a restored group containing fascia shows it until the user hides fascia', async ({ page }) => {
  await openWithGroup(page, fasciaGroup)
  const fasciaToggle = page.getByRole('checkbox', { name: 'Show fascia' })
  await expect(fasciaToggle).toBeChecked()
  await expect(page.getByRole('heading', { name: '2 related structures' })).toBeVisible()
  await fasciaToggle.click()
  await expect(fasciaToggle).not.toBeChecked()
  await expect(page.locator('#selected-group-heading')).toHaveCount(0)
})

test('manual part selection clears the group from its history entry', async ({ page }) => {
  await openWithGroup(page)
  await expect(page.getByRole('heading', { name: '2 related structures' })).toBeVisible()
  await page.getByRole('button', { name: /^Focus .* individually$/ }).first().click()
  await expect(page.locator('#selected-group-heading')).toHaveCount(0)
  await expect(page.locator('#selected-part-heading')).toBeVisible()
  await page.reload()
  await expect(page.locator('#selected-group-heading')).toHaveCount(0)
  await expect(page.locator('#selected-part-heading')).toBeVisible()
})

test('region navigation clears the group and back restores an untouched group entry', async ({ page }) => {
  await openWithGroup(page)
  await expect(page.getByRole('heading', { name: '2 related structures' })).toBeVisible()
  await page.getByRole('button', { name: /Arm & Hand/ }).first().click()
  await expect(page).toHaveURL(/region=arm-and-hand/)
  await expect(page.locator('#selected-group-heading')).toHaveCount(0)
  await page.goBack()
  await expect(page.getByRole('heading', { name: '2 related structures' })).toBeVisible()
  await page.goForward()
  await expect(page.locator('#selected-group-heading')).toHaveCount(0)
})

test('system and reset actions clear the active group', async ({ page }) => {
  await openWithGroup(page)
  await expect(page.getByRole('heading', { name: '2 related structures' })).toBeVisible()
  await page.getByRole('switch', { name: 'Muscular model' }).click()
  await expect(page).toHaveURL(/system=skeletal/)
  await page.getByRole('button', { name: 'Open panel', exact: true }).click()
  await expect(page.locator('#selected-group-heading')).toHaveCount(0)

  await page.goBack()
  await expect(page.getByRole('heading', { name: '2 related structures' })).toBeVisible()
  await page.getByRole('button', { name: 'Reset view' }).click()
  await page.getByRole('button', { name: 'Open panel', exact: true }).click()
  await expect(page.locator('#selected-group-heading')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('#selected-group-heading')).toHaveCount(0)
})

test('Learn clears the active group', async ({ page }) => {
  await openWithGroup(page)
  await expect(page.getByRole('heading', { name: '2 related structures' })).toBeVisible()
  await page.getByRole('button', { name: 'Learn', exact: true }).click()
  await expect(page.getByLabel('Learn session')).toBeVisible()
  await page.getByRole('button', { name: 'Close Learn' }).click()
  await expect(page.locator('#selected-group-heading')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('#selected-group-heading')).toHaveCount(0)
})

test('stale group responses do not override navigation away and back', async ({ page }) => {
  let submitted
  let releaseResponse
  await page.route('**/api/chat', async (route) => {
    submitted = route.request().postDataJSON()
    await new Promise((resolve) => { releaseResponse = resolve })
    await returnMockGroup(route)
  })
  await page.goto('/explore?system=skeletal&region=head-and-neck')
  await page.getByRole('button', { name: 'Ask Vesalius', exact: true }).click()
  await page.getByRole('textbox', { name: 'Your question' }).fill('Show these structures')
  await page.getByRole('button', { name: 'Send question' }).click()
  await expect.poll(() => submitted).toBeTruthy()

  await page.getByRole('button', { name: /Chest & Upper Back/ }).first().click()
  await page.getByRole('button', { name: /Head & Neck/ }).first().click()
  releaseResponse()

  await expect(page).toHaveURL(/system=skeletal&region=head-and-neck/)
  await expect(page.locator('#selected-group-heading')).toHaveCount(0)
})
