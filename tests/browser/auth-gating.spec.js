import { test, expect } from '@playwright/test'
import { mockSupabaseAuth } from './helpers/mockAuth.js'

test('3D model is browsable without login, while Learn, My notes, and Ask Vesalius require sign in', async ({ page }) => {
  await mockSupabaseAuth(page, { signedIn: false })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?region=chest-and-upper-back')
  await expect(page.locator('[data-viewer-page]')).toBeVisible()

  // Public 3D browsing works without login: part selection & descriptions stay unlocked.
  await page.getByRole('button', { name: 'Body of sternum', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Body of sternum', level: 3 })).toBeVisible()

  // Locked features open the Auth modal instead of the feature.
  const authDialog = page.locator('#vesalius-auth-dialog')
  await page.getByRole('button', { name: 'Learn', exact: true }).click()
  await expect(authDialog).toBeVisible()
  await expect(authDialog).not.toContainText('Sign in to use Learn modes and sync your scores.')
  await expect(page.getByLabel('Learn session')).toHaveCount(0)
  await page.getByRole('button', { name: 'Close sign in dialog' }).click()
  await expect(authDialog).toBeHidden()

  await page.getByRole('button', { name: 'My notes' }).click()
  await expect(authDialog).toBeVisible()
  await expect(page.locator('#my-notes-dialog')).toBeHidden()
  await page.getByRole('button', { name: 'Close sign in dialog' }).click()

  await page.getByRole('button', { name: 'Ask Vesalius', exact: true }).click()
  await expect(authDialog).toBeVisible()

  // Sign in tab asks only for Email and Password, supports toggling password visibility, and displays saved username.
  await expect(authDialog.getByLabel('Username')).toBeHidden()
  await authDialog.getByLabel('Email').fill('student@vesalius.test')
  const passwordInput = authDialog.getByLabel('Password', { exact: true })
  await passwordInput.fill('secret123')
  await expect(passwordInput).toHaveAttribute('type', 'password')
  await authDialog.getByRole('button', { name: 'Show password' }).click()
  await expect(passwordInput).toHaveAttribute('type', 'text')
  await authDialog.getByRole('button', { name: 'Hide password' }).click()
  await expect(passwordInput).toHaveAttribute('type', 'password')
  await authDialog.getByRole('button', { name: 'Show password' }).click()
  await authDialog.getByRole('tab', { name: 'Create account' }).click()
  await expect(passwordInput).toHaveAttribute('type', 'password')
  await authDialog.getByRole('tab', { name: 'Sign in' }).click()
  await authDialog.getByRole('button', { name: 'Sign in' }).last().click()
  await expect(authDialog).toBeHidden()
  await expect(page.locator('#vesalius-chat')).toHaveAttribute('data-open', 'true')
  const studyCard = page.locator('section[aria-labelledby="study-heading"]')
  await expect(studyCard.locator('.explore-account-email')).toHaveText('DrVesalius')
  await expect(studyCard).not.toContainText('student@vesalius.test')

  // Skeletal viewer uses the red highlight accent.
  await expect(page.locator('[data-viewer-page]')).toHaveCSS('--model-highlight', '#dc2626')

  // Signing out closes open locked panels and re-locks them.
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.locator('#vesalius-chat')).toHaveAttribute('data-open', 'false')
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()

  // Create account tab collects Username and displays it on the Study panel.
  await studyCard.getByRole('button', { name: 'Sign in' }).click()
  await expect(authDialog).toBeVisible()
  await authDialog.getByRole('tab', { name: 'Create account' }).click()
  await expect(authDialog.getByLabel('Username')).toBeVisible()
  await authDialog.getByLabel('Email').fill('new@vesalius.test')
  await authDialog.getByLabel('Password', { exact: true }).fill('secret123')
  await authDialog.getByRole('button', { name: 'Create account' }).last().click()
  await expect(authDialog.getByRole('alert')).toHaveText('Enter your username, email, and password.')

  await authDialog.getByLabel('Username').fill('AnatomyStudent')
  await authDialog.getByRole('button', { name: 'Create account' }).last().click()
  await expect(authDialog).toBeHidden()
  await expect(studyCard.locator('.explore-account-email')).toHaveText('AnatomyStudent')
  await expect(studyCard).not.toContainText('new@vesalius.test')
})

test('legacy account without saved username hides full email on the Study panel', async ({ page }) => {
  await mockSupabaseAuth(page, {
    signedIn: true,
    user: {
      id: '00000000-0000-4000-8000-000000000002',
      aud: 'authenticated',
      role: 'authenticated',
      email: 'legacy@vesalius.test',
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: {},
      created_at: '2026-01-01T00:00:00.000Z',
    },
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?region=chest-and-upper-back')
  const studyCard = page.locator('section[aria-labelledby="study-heading"]')
  await expect(studyCard.locator('.explore-account-email')).toHaveText('legacy')
  await expect(studyCard).not.toContainText('legacy@vesalius.test')
})

test('landing header uses a single Sign in CTA and footers show only copyright text', async ({ page }) => {
  await mockSupabaseAuth(page, { signedIn: false })
  await page.setViewportSize({ width: 1440, height: 900 })

  for (const path of ['/', '/choose-model', '/about']) {
    await page.goto(path)
    const headerActions = page.locator('.site-header-actions')
    await expect(headerActions.getByRole('button', { name: 'Sign in' })).toHaveCount(1)
    await expect(headerActions.getByRole('link', { name: /Get started/i })).toHaveCount(0)

    const footer = page.locator('footer')
    await expect(footer).toHaveText('© 2026 Vesalius3D. All rights reserved.')
    await expect(footer.locator('a, svg')).toHaveCount(0)
  }

  await page.goto('/')
  await page.locator('.site-header-actions').getByRole('button', { name: 'Sign in' }).click()
  const authDialog = page.locator('#vesalius-auth-dialog')
  await expect(authDialog).toBeVisible()
  await authDialog.getByLabel('Email').fill('student@vesalius.test')
  await authDialog.getByLabel('Password', { exact: true }).fill('secret123')
  await authDialog.getByRole('button', { name: 'Sign in' }).last().click()
  await expect(page).toHaveURL(/\/explore$/)
  await expect(page.locator('[data-viewer-page]')).toBeVisible()
})

test('sign out flushes pending note edits, aborts on save error, and ignores stale note loads', async ({ page }) => {
  await mockSupabaseAuth(page, { signedIn: true })
  const noteId = '00000000-0000-4000-8000-000000000099'
  let failSave = true
  let savedTitle = 'Initial note'
  let saveCalls = 0
  let releaseDelayedLoad = null
  let delayNextNotesGet = false

  await page.route('**/rest/v1/notes**', async (route) => {
    const url = new URL(route.request().url())
    if (delayNextNotesGet) {
      delayNextNotesGet = false
      await new Promise((resolve) => { releaseDelayedLoad = resolve })
    }
    if (url.searchParams.get('id')?.startsWith('eq.')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: noteId,
          title: savedTitle,
          body: 'Sternum notes',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
          note_references: [],
        }),
      })
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{
        id: noteId,
        title: savedTitle,
        updated_at: '2026-01-01T00:00:00.000Z',
        note_references: [{ count: 0 }],
      }]),
    })
  })

  await page.route('**/rest/v1/rpc/save_note**', async (route) => {
    saveCalls += 1
    const body = route.request().postDataJSON()
    if (failSave) {
      failSave = false
      return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'Save failed.' }) })
    }
    savedTitle = body.p_title
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: noteId,
        title: savedTitle,
        body: body.p_body,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:01:00.000Z',
        references: [],
      }),
    })
  })

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?region=chest-and-upper-back')
  await page.getByRole('button', { name: 'My notes' }).click()
  const titleInput = page.locator('#my-notes-dialog').getByLabel('Note title')
  await expect(titleInput).toHaveValue('Initial note')

  // Edit and sign out immediately: failed flush must abort sign-out and surface the error.
  await titleInput.fill('Unsaved edit')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
  await expect(page.locator('#my-notes-dialog')).toContainText('Save failed.')
  expect(saveCalls).toBe(1)

  // Retry sign out: flush succeeds and persists the edit before signing out.
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  expect(savedTitle).toBe('Unsaved edit')
  expect(saveCalls).toBe(2)

  // Sign back in with a delayed notes load, sign out before it resolves, then resolve it:
  // stale notes must not repopulate after sign-out.
  delayNextNotesGet = true
  await page.getByRole('button', { name: 'Sign in' }).click()
  const authDialog = page.locator('#vesalius-auth-dialog')
  await authDialog.getByLabel('Email').fill('student@vesalius.test')
  await authDialog.getByLabel('Password').fill('secret123')
  await authDialog.getByRole('button', { name: 'Sign in' }).last().click()
  await expect(authDialog).toBeHidden()
  await page.getByRole('button', { name: 'My notes' }).click()
  await expect.poll(() => Boolean(releaseDelayedLoad)).toBe(true)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  releaseDelayedLoad()
  await page.waitForTimeout(100)
  await expect(page.locator('.explore-study-count')).toHaveCount(0)
})
