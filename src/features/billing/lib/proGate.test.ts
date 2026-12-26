import { createHash } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { createAdminClient, createClient, profile, entitlement } = vi.hoisted(() => ({
  createAdminClient: vi.fn(),
  createClient: vi.fn(),
  profile: vi.fn(),
  entitlement: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createAdminClient, createClient }))

import { getProAccess, requireProUser } from './proGate'

const DAY = 24 * 60 * 60 * 1000
const future = () => new Date(Date.now() + 10 * DAY).toISOString()
const past = () => new Date(Date.now() - 10 * DAY).toISOString()

function row(overrides: Record<string, unknown> = {}) {
  return { status: 'active', current_period_end: future(), grace_period_ends_at: null, revoked_at: null, source: 'stripe',
    source_reference_hash: createHash('sha256').update('stripe:sub_test').digest('hex'),
    metadata: { plan: 'kivora-pro-mensal-2990', devMode: false }, ...overrides }
}

beforeEach(() => {
  profile.mockReset().mockResolvedValue({ data: { role: 'member' }, error: null })
  entitlement.mockReset().mockResolvedValue({ data: null, error: null })
  createAdminClient.mockReset().mockReturnValue({
    from: (table: string) => {
      const query = { select: () => query, eq: () => query, maybeSingle: table === 'profiles' ? profile : table === 'pro_entitlements' ? entitlement
        : async () => ({ data: { provider_subscription_id: 'sub_test' }, error: null }) }
      return query
    },
  })
  createClient.mockReset().mockResolvedValue({ auth: { getUser: async () => ({ data: { user: { id: 'member-1' } } }) } })
})

afterEach(() => vi.unstubAllEnvs())

describe('getProAccess', () => {
  it('is not Pro without a paid entitlement', async () => {
    expect(await getProAccess('member-1')).toEqual({ pro: false, via: null })
  })

  it('is Pro with an active paid month', async () => {
    entitlement.mockResolvedValue({ data: row(), error: null })
    expect(await getProAccess('member-2')).toEqual({ pro: true, via: 'subscription' })
  })

  it('is not Pro once the month and the grace period are over', async () => {
    entitlement.mockResolvedValue({ data: row({ current_period_end: past() }), error: null })
    expect((await getProAccess('member-3')).pro).toBe(false)
  })

  it('is not Pro when revoked or cancelled', async () => {
    entitlement.mockResolvedValue({ data: row({ revoked_at: past() }), error: null })
    expect((await getProAccess('member-4')).pro).toBe(false)
    entitlement.mockResolvedValue({ data: row({ status: 'canceled' }), error: null })
    expect((await getProAccess('member-5')).pro).toBe(false)
  })

  it('ignores a test-mode purchase in production', async () => {
    entitlement.mockResolvedValue({ data: row({ metadata: { devMode: true, plan: 'kivora-pro-mensal-2990' } }), error: null })
    vi.stubEnv('VERCEL_ENV', 'production')
    expect((await getProAccess('member-6')).pro).toBe(false)
    vi.stubEnv('VERCEL_ENV', 'preview')
    expect((await getProAccess('member-7')).pro).toBe(true)
  })

  it.each([{ source: 'other' }, { current_period_end: null }, { status: 'trialing' },
    { metadata: { devMode: false, plan: 'wrong' } }, { source_reference_hash: 'other' }])(
    'refuses an unverified subscription %j', async bad => {
      entitlement.mockResolvedValue({ data: row(bad), error: null })
      expect((await getProAccess('member-1')).pro).toBe(false)
    },
  )

  it('counts admins as Pro', async () => {
    profile.mockResolvedValue({ data: { role: 'admin' }, error: null })
    expect(await getProAccess('admin-1')).toEqual({ pro: true, via: 'admin' })
  })

  it('fails closed when the database cannot be read', async () => {
    entitlement.mockResolvedValue({ data: null, error: { message: 'boom' } })
    expect((await getProAccess('member-8')).pro).toBe(false)
    createAdminClient.mockReturnValue(null)
    expect((await getProAccess('member-9')).pro).toBe(false)
  })
})

describe('requireProUser', () => {
  it('refuses a signed-out request', async () => {
    createClient.mockResolvedValue({ auth: { getUser: async () => ({ data: { user: null } }) } })
    expect(await requireProUser()).toMatchObject({ ok: false, reason: 'unauthenticated' })
  })

  it('refuses a member without Pro', async () => {
    expect(await requireProUser()).toMatchObject({ ok: false, reason: 'not_pro' })
  })
})
