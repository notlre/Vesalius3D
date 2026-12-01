const STORAGE_KEY = 'sb-test-auth-token'

export const TEST_USER = {
  id: '00000000-0000-4000-8000-000000000001',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'student@vesalius.test',
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: { username: 'DrVesalius' },
  created_at: '2026-01-01T00:00:00.000Z',
}

export function createSession(user = TEST_USER) {
  const expiresAt = Math.floor(Date.now() / 1000) + 3600
  return {
    access_token: 'mock-access-token',
    refresh_token: 'mock-refresh-token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: expiresAt,
    user,
  }
}

export async function mockSupabaseAuth(page, { signedIn = true, user = TEST_USER } = {}) {
  let currentUser = { ...user, user_metadata: { ...(user.user_metadata ?? {}) } }
  const session = createSession(currentUser)
  if (signedIn) {
    await page.addInitScript(({ key, value }) => {
      window.localStorage.setItem(key, JSON.stringify(value))
    }, { key: STORAGE_KEY, value: session })
  }

  await page.route('**/auth/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path.endsWith('/token') || path.endsWith('/signup')) {
      const body = request.postDataJSON?.() ?? null
      if (body?.data && typeof body.data === 'object') {
        currentUser = { ...currentUser, user_metadata: { ...currentUser.user_metadata, ...body.data } }
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(createSession(currentUser)),
      })
    }
    if (path.endsWith('/user')) {
      if (request.method() === 'PUT') {
        const body = request.postDataJSON?.() ?? null
        if (body?.data && typeof body.data === 'object') {
          currentUser = { ...currentUser, user_metadata: { ...currentUser.user_metadata, ...body.data } }
        }
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(currentUser) })
    }
    if (path.endsWith('/logout')) {
      return route.fulfill({ status: 204, body: '' })
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
  })

  await page.route('**/rest/v1/learn_progress**', async (route) => {
    const method = route.request().method()
    if (method === 'GET') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
    }
    return route.fulfill({ status: 201, contentType: 'application/json', body: '[]' })
  })

  await page.route('**/rest/v1/notes**', async (route) => {
    const method = route.request().method()
    if (method === 'GET') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
    }
    return route.fulfill({ status: 204, body: '' })
  })

  return { session, user }
}
