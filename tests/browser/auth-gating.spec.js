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
  await expect(page.getByLabel('Learn session')).toHaveCount(0)
  await page.getByRole('button', { name: 'Close sign in dialog' }).click()
  await expect(authDialog).toBeHidden()

  await page.getByRole('button', { name: 'My notes' }).click()
  await expect(authDialog).toBeVisible()
  await expect(page.locator('#my-notes-dialog')).toBeHidden()
  await page.getByRole('button', { name: 'Close sign in dialog' }).click()

  await page.getByRole('button', { name: 'Ask Vesalius', exact: true }).click()
  await expect(authDialog).toBeVisible()

  // Signing in through the modal resumes the clicked feature (Ask Vesalius) in place.
  await authDialog.getByLabel('Email').fill('student@vesalius.test')
  await authDialog.getByLabel('Password').fill('secret123')
  await authDialog.getByRole('button', { name: 'Sign in' }).last().click()
  await expect(authDialog).toBeHidden()
  await expect(page.locator('#vesalius-chat')).toHaveAttribute('data-open', 'true')

  // Signing out closes open locked panels and re-locks them.
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.locator('#vesalius-chat')).toHaveAttribute('data-open', 'false')
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
})
