import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { exchangeCodeForSession, rows, recordSecurityEvent } = vi.hoisted(() => ({
  exchangeCodeForSession: vi.fn(),
  rows: {} as Record<string, unknown>,
  recordSecurityEvent: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/config', () => ({ supabaseUrl: 'https://project.supabase.co', supabaseAnonKey: 'public' }))
vi.mock('@/features/security/lib/security', () => ({ getRequestIp: () => '203.0.113.1', recordSecurityEvent }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { exchangeCodeForSession },
    from: (table: string) => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: rows[table] ?? null, error: null }) }) }),
    }),
  }),
}))

import { GET } from './route'

const origin = 'https://kivora.example'

async function visit(query: string, next?: string) {
  const headers = next ? { cookie: `kivora-google-next=${encodeURIComponent(next)}` } : undefined
  const response = await GET(new NextRequest(`${origin}/auth/callback${query}`, { headers }))
  return { response, location: response.headers.get('location') }
}

beforeEach(() => {
  exchangeCodeForSession.mockReset().mockResolvedValue({ data: { session: { user: { id: 'user-1' } } }, error: null })
  recordSecurityEvent.mockReset().mockResolvedValue(undefined)
  for (const table of Object.keys(rows)) delete rows[table]
})

describe('Google callback', () => {
  it('signs in on the server, leaves for home and forgets the saved destination', async () => {
    rows.profiles = { role: 'member', created_at: '2026-12-20T00:00:00Z' }
    const { response, location } = await visit('?code=example')
    expect(exchangeCodeForSession).toHaveBeenCalledExactlyOnceWith('example')
    expect(location).toBe('/home')
    expect(response.status).toBe(303)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('referrer-policy')).toBe('no-referrer')
    expect(response.cookies.get('kivora-google-next')?.value).toBe('')
  })

  it('returns to the study page the person came from', async () => {
    expect((await visit('?code=example', '/review?mode=guided')).location).toBe('/review?mode=guided')
  })

  it.each(['https://evil.example/home', '//evil.example', '/admin/dashboard', '/auth/confirm?code=x'])(
    'never follows a saved destination outside the study pages: %s', async (next) => {
      expect((await visit('?code=example', next)).location).toBe('/home')
    },
  )

  it('takes an admin to the panel, unless the introduction is still pending', async () => {
    rows.profiles = { role: 'admin', created_at: '2026-01-01T00:00:00Z' }
    expect((await visit('?code=example')).location).toBe('/admin/dashboard')
    rows.user_onboarding = { onboarding_completed_at: null }
    expect((await visit('?code=example')).location).toBe('/home')
  })

  it('keeps the destination when the person gives up at Google, without logging a failure', async () => {
    const { location } = await visit('?error=access_denied&error_description=denied', '/pro')
    expect(location).toBe('/login?google=cancelled&next=%2Fpro')
    expect(exchangeCodeForSession).not.toHaveBeenCalled()
    expect(recordSecurityEvent).not.toHaveBeenCalled()
  })

  it.each([
    '?error=server_error&error_code=unexpected_failure',
    '?error=access_denied&error_code=signup_disabled',
    '',
    `?code=${'x'.repeat(257)}`,
  ])('reports any other ending as a failure: %s', async (query) => {
    expect((await visit(query)).location).toBe('/login?google=failed')
    expect(exchangeCodeForSession).not.toHaveBeenCalled()
  })

  it('treats a refused or lost code exchange as a failure', async () => {
    exchangeCodeForSession.mockResolvedValueOnce({ data: { session: null }, error: { code: 'bad_code_verifier' } })
    expect((await visit('?code=example')).location).toBe('/login?google=failed')
    exchangeCodeForSession.mockRejectedValueOnce(new Error('offline'))
    expect((await visit('?code=example')).location).toBe('/login?google=failed')
  })
})
