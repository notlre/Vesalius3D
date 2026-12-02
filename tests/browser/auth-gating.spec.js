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
