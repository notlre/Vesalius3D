import { ServiceError } from './gemini.js'

const BEARER = /^Bearer\s+([^\s]+)$/i

export async function requireUser(request) {
  const match = (request.headers.get('authorization') ?? '').trim().match(BEARER)
  if (!match) throw new ServiceError('Sign in to ask Vesalius.', 401, { category: 'unauthorized' })

  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '')
  const key = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
  if (!url || !key) {
    throw new ServiceError('Authentication service is not configured.', 503, { category: 'auth_unavailable' })
  }

  let response
  try {
    response = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: key, Authorization: `Bearer ${match[1]}` },
      signal: AbortSignal.timeout(5000),
    })
  } catch {
    throw new ServiceError('Authentication service is temporarily unavailable.', 503, { category: 'auth_unavailable' })
  }

  if (response.status === 401 || response.status === 403) {
    throw new ServiceError('Your session expired. Sign in again to ask Vesalius.', 401, { category: 'unauthorized' })
  }
  if (!response.ok) {
    throw new ServiceError('Authentication service is temporarily unavailable.', 503, { category: 'auth_unavailable' })
  }

  const user = await response.json().catch(() => null)
  if (!user?.id) {
    throw new ServiceError('Your session expired. Sign in again to ask Vesalius.', 401, { category: 'unauthorized' })
  }
  return { id: user.id, email: user.email ?? null }
}
