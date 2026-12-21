import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { signInWithOAuth, isRateLimited, cookieStore, headerList } = vi.hoisted(() => ({
  signInWithOAuth: vi.fn(),
  isRateLimited: vi.fn(),
  cookieStore: { set: vi.fn(), delete: vi.fn() },
  headerList: new Map<string, string>(),
}))

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: async () => cookieStore, headers: async () => headerList }))
vi.mock('@/lib/supabase/config', () => ({ supabaseUrl: 'https://project.supabase.co', supabaseAnonKey: 'public' }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { signInWithOAuth } }) }))
vi.mock('@/features/security/lib/security', () => ({ getClientIp: async () => '203.0.113.1', isRateLimited }))

import { shouldShowGoogleButton } from '@/features/auth/lib/googleAuth'
import { startGoogleSignIn } from './google-auth-actions'

const authorizeUrl = 'https://project.supabase.co/auth/v1/authorize?provider=google'

function provider(google: unknown, ok = true) {
  const request = vi.fn().mockResolvedValue({ ok, json: async () => ({ external: { google } }) })
  vi.stubGlobal('fetch', request)
  return request
}

beforeEach(() => {
  signInWithOAuth.mockReset().mockResolvedValue({ data: { url: authorizeUrl }, error: null })
  isRateLimited.mockReset().mockResolvedValue(false)
  cookieStore.set.mockReset()
  cookieStore.delete.mockReset()
  headerList.clear()
  headerList.set('origin', 'https://kivora.example')
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('starting a Google sign-in', () => {
  it('returns the address to leave for and comes back to the same origin', async () => {
    provider(true)
    expect(await startGoogleSignIn('/review')).toEqual({ ok: true, url: authorizeUrl })
    expect(signInWithOAuth).toHaveBeenCalledExactlyOnceWith({
      provider: 'google',
      options: { redirectTo: 'https://kivora.example/auth/callback', skipBrowserRedirect: true },
    })
    expect(cookieStore.set).toHaveBeenCalledExactlyOnceWith('kivora-google-next', '/review', expect.objectContaining({ httpOnly: true, sameSite: 'lax' }))
  })

  it('drops a destination it does not recognise', async () => {
    provider(true)
    await startGoogleSignIn('https://evil.example')
    expect(cookieStore.set).not.toHaveBeenCalled()
    expect(cookieStore.delete).toHaveBeenCalledWith('kivora-google-next')
  })

  it('never leaves the site while the provider is off or cannot be checked', async () => {
    provider(false)
    expect(await startGoogleSignIn(null)).toEqual({ ok: false, notice: 'off' })
    provider(true, false)
    expect(await startGoogleSignIn(null)).toEqual({ ok: false, notice: 'off' })
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    expect(await startGoogleSignIn(null)).toEqual({ ok: false, notice: 'off' })
    expect(signInWithOAuth).not.toHaveBeenCalled()
  })

  it('slows down repeated attempts and refuses an unexpected address', async () => {
    provider(true)
    isRateLimited.mockResolvedValueOnce(true)
    expect(await startGoogleSignIn(null)).toEqual({ ok: false, notice: 'busy' })
    signInWithOAuth.mockResolvedValueOnce({ data: { url: 'https://evil.example/' }, error: null })
    expect(await startGoogleSignIn(null)).toEqual({ ok: false, notice: 'failed' })
    headerList.clear()
    expect(await startGoogleSignIn(null)).toEqual({ ok: false, notice: 'failed' })
  })
})

describe('showing the button', () => {
  it('follows the provider in production and always shows in previews', async () => {
    vi.stubEnv('VERCEL_ENV', 'production')
    provider(false)
    expect(await shouldShowGoogleButton()).toBe(false)
    provider(true)
    expect(await shouldShowGoogleButton()).toBe(true)
    vi.stubEnv('VERCEL_ENV', 'preview')
    provider(false)
    expect(await shouldShowGoogleButton()).toBe(true)
  })
})
