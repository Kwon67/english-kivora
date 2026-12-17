import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { createAdminClient, maybeSingle, rpc, update, insert } = vi.hoisted(() => ({
  createAdminClient: vi.fn(),
  maybeSingle: vi.fn(),
  rpc: vi.fn(),
  update: vi.fn(),
  insert: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createAdminClient }))
vi.mock('@/features/security/lib/security', () => ({ recordSecurityEvent: vi.fn().mockResolvedValue(undefined) }))

import { createHmac } from 'crypto'
import { ABACATE_WEBHOOK_HMAC_KEY, applyAbacateWebhook, verifyAbacateWebhook, verifySubscription } from './abacatePay'

const fetchMock = vi.fn()

function event(type: string, { devMode = false, subscription = {}, checkout = { id: 'bill_001' } }: {
  devMode?: boolean
  subscription?: Record<string, unknown>
  checkout?: Record<string, unknown> | null
} = {}) {
  return JSON.stringify({
    id: `evt_${type}`,
    event: type,
    apiVersion: 2,
    devMode,
    data: {
      subscription: { id: 'subs_001', frequency: 'MONTHLY', updatedAt: '2026-12-07T12:00:00Z', ...subscription },
      ...(checkout ? { checkout } : {}),
      customer: { id: 'cust_001' },
    },
  })
}

function apiSubscription(overrides: Record<string, unknown> = {}) {
  return {
    id: 'subs_001', checkoutId: 'bill_001', customerId: 'cust_001', status: 'ACTIVE', amount: 2990, devMode: false,
    createdAt: '2026-12-07T12:00:00Z', ...overrides,
  }
}

function answer(data: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ data, error: null, success: true }), { status }))
}

beforeEach(() => {
  vi.stubEnv('ABACATEPAY_API_KEY', 'abc_prod_test_key_for_unit_tests')
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
  maybeSingle.mockReset().mockResolvedValue({ data: null, error: null })
  rpc.mockReset()
  insert.mockReset().mockResolvedValue({ error: null })
  const updateChain: { eq: () => unknown; then: (resolve: (value: { error: null }) => unknown) => unknown } = {
    eq: () => updateChain,
    then: resolve => resolve({ error: null }),
  }
  update.mockReset().mockReturnValue(updateChain)
  createAdminClient.mockReset().mockReturnValue({
    from: vi.fn(() => {
      const query = { select: () => query, eq: () => query, in: () => query, gte: () => query, order: () => query, limit: () => query, maybeSingle, update, insert }
      return query
    }),
    rpc,
  })
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('first payment (subscription.completed)', () => {
  it('ignores a checkout this server never opened', async () => {
    maybeSingle.mockResolvedValueOnce({ data: null, error: null })
    expect(await applyAbacateWebhook(event('subscription.completed'))).toEqual({ applied: false, reason: 'checkout_not_ours' })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(rpc).not.toHaveBeenCalled()
  })

  it('does not unlock Pro until Abacate Pay confirms the subscription is active', async () => {
    maybeSingle.mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null })
    answer(apiSubscription({ status: 'PENDING' }))
    expect(await applyAbacateWebhook(event('subscription.completed'))).toEqual({ applied: false, reason: 'payment_not_confirmed' })
    expect(rpc).not.toHaveBeenCalled()
  })

  it.each([
    ['a lower amount', { amount: 100 }],
    ['a test-mode subscription on a live key', { devMode: true }],
    ['another checkout', { checkoutId: 'bill_other' }],
    ['a non-subscription id', { id: 'bill_001' }],
  ])('refuses %s', async (_label, overrides) => {
    maybeSingle.mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null })
    answer(apiSubscription(overrides))
    expect(await applyAbacateWebhook(event('subscription.completed'))).toEqual({ applied: false, reason: 'payment_not_confirmed' })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('grants Pro to the user who opened the checkout, for one paid month', async () => {
    maybeSingle.mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null })
    answer(apiSubscription())
    rpc.mockResolvedValueOnce({ data: { applied: true }, error: null })

    expect(await applyAbacateWebhook(event('subscription.completed'))).toEqual({ applied: true })
    const [url] = fetchMock.mock.calls[0]
    expect(String(url)).toBe('https://api.abacatepay.com/v2/subscriptions/get?id=subs_001')
    expect(rpc).toHaveBeenCalledExactlyOnceWith('apply_abacatepay_subscription_event', expect.objectContaining({
      p_user_id: 'member-1',
      p_entitlement_status: 'active',
      p_provider_subscription_id: 'subs_001',
      p_provider_checkout_id: 'bill_001',
      p_current_period_end: '2027-01-07T12:00:00.000Z',
      p_metadata: expect.objectContaining({ devMode: false }),
    }))
  })
})

describe('events that never unlock Pro', () => {
  it('ignores a test-mode event on a live deployment', async () => {
    expect(await applyAbacateWebhook(event('subscription.completed', { devMode: true }))).toEqual({
      applied: false, reason: 'environment_mismatch',
    })
    expect(createAdminClient).not.toHaveBeenCalled()
  })

  it('ignores a live event on a test deployment', async () => {
    vi.stubEnv('ABACATEPAY_API_KEY', 'abc_dev_test_key')
    expect(await applyAbacateWebhook(event('subscription.renewed'))).toEqual({ applied: false, reason: 'environment_mismatch' })
  })

  it('does not unlock on a trial', async () => {
    expect(await applyAbacateWebhook(event('subscription.trial_started'))).toEqual({ applied: false, reason: 'trial_not_offered' })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('fails without an API key', async () => {
    vi.stubEnv('ABACATEPAY_API_KEY', '')
    await expect(applyAbacateWebhook(event('subscription.completed'))).rejects.toThrow()
  })
})

describe('renewals and cancellations', () => {
  it('requires a link made by this server and an existing entitlement', async () => {
    maybeSingle.mockResolvedValueOnce({ data: null, error: null })
    expect(await applyAbacateWebhook(event('subscription.renewed'))).toMatchObject({ applied: false, reason: 'subscription_not_linked' })

    maybeSingle
      .mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null })
      .mockResolvedValueOnce({ data: null, error: null })
    expect(await applyAbacateWebhook(event('subscription.renewed'))).toMatchObject({ applied: false, reason: 'subscription_not_active' })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('moves the paid period forward only when Abacate Pay confirms', async () => {
    maybeSingle
      .mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null })
      .mockResolvedValueOnce({ data: { status: 'active', revoked_at: null, current_period_end: '2026-12-07T12:00:00Z', metadata: {} }, error: null })
    answer(apiSubscription({ status: 'CANCELLED' }))
    expect(await applyAbacateWebhook(event('subscription.renewed'))).toEqual({ applied: false, reason: 'payment_not_confirmed' })

    maybeSingle
      .mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null })
      .mockResolvedValueOnce({ data: { status: 'active', revoked_at: null, current_period_end: '2026-12-07T12:00:00Z', metadata: {} }, error: null })
    answer(apiSubscription())
    rpc.mockResolvedValueOnce({ data: { applied: true }, error: null })
    expect(await applyAbacateWebhook(event('subscription.renewed'))).toEqual({ applied: true })
    expect(rpc).toHaveBeenCalledExactlyOnceWith('apply_abacatepay_subscription_event', expect.objectContaining({
      p_user_id: 'member-1', p_entitlement_status: 'active', p_current_period_end: '2027-01-07T12:00:00.000Z',
    }))
  })

  it('keeps the paid month when the member cancels for the next cycle', async () => {
    maybeSingle
      .mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null })
      .mockResolvedValueOnce({ data: { status: 'active', revoked_at: null, current_period_end: '2099-12-30T00:00:00Z', metadata: {} }, error: null })
    rpc.mockResolvedValueOnce({ data: { applied: true }, error: null })

    expect(await applyAbacateWebhook(event('subscription.cancelled', { subscription: { cancelPolicy: 'NEXT_CYCLE' } })))
      .toEqual({ applied: true, cancelAtPeriodEnd: true })
    expect(rpc).toHaveBeenCalledWith('apply_abacatepay_subscription_event', expect.objectContaining({ p_entitlement_status: null }))
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      grace_period_ends_at: '2099-12-30T00:00:00Z',
      metadata: { cancelAtPeriodEnd: true },
    }))
  })

  it('keeps the paid month on any cancellation while that month is still running', async () => {
    maybeSingle
      .mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null })
      .mockResolvedValueOnce({ data: { status: 'active', revoked_at: null, current_period_end: '2099-12-30T00:00:00Z', metadata: {} }, error: null })
    rpc.mockResolvedValueOnce({ data: { applied: true }, error: null })
    expect(await applyAbacateWebhook(event('subscription.cancelled', { subscription: { cancelPolicy: 'NOW' } })))
      .toEqual({ applied: true, cancelAtPeriodEnd: true })
  })

  it('ends access at once when cancelled with no paid month left', async () => {
    maybeSingle
      .mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null })
      .mockResolvedValueOnce({ data: { status: 'active', revoked_at: null, current_period_end: '2020-12-30T00:00:00Z', metadata: {} }, error: null })
    rpc.mockResolvedValueOnce({ data: { applied: true }, error: null })
    await applyAbacateWebhook(event('subscription.cancelled', { subscription: { cancelPolicy: 'NOW' } }))
    expect(rpc).toHaveBeenCalledWith('apply_abacatepay_subscription_event', expect.objectContaining({ p_entitlement_status: 'revoked' }))
    expect(update).not.toHaveBeenCalled()
  })
})

describe('attempts to get Pro or charge twice', () => {
  const activeEntitlement = { status: 'active', revoked_at: null, current_period_end: '2099-01-01T00:00:00Z', grace_period_ends_at: null, metadata: {} }

  it('stops a second subscription for someone already Pro instead of charging twice', async () => {
    maybeSingle
      .mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null })
      .mockResolvedValueOnce({ data: { provider_subscription_id: 'subs_first' }, error: null })
      .mockResolvedValueOnce({ data: activeEntitlement, error: null })
    answer(apiSubscription())
    answer({ id: 'subs_001', status: 'CANCELLED' })

    expect(await applyAbacateWebhook(event('subscription.completed'))).toEqual({ applied: false, reason: 'duplicate_subscription' })
    expect(rpc).not.toHaveBeenCalled()
    const [cancelUrl, cancelInit] = fetchMock.mock.calls[1]
    expect(String(cancelUrl)).toBe('https://api.abacatepay.com/v2/subscriptions/cancel')
    expect(JSON.parse(String(cancelInit.body))).toEqual({ id: 'subs_001' })
  })

  it('ends access and stops future charges after a refund or chargeback', async () => {
    for (const type of ['checkout.refunded', 'checkout.disputed', 'checkout.lost']) {
      fetchMock.mockReset()
      rpc.mockReset().mockResolvedValueOnce({ data: { applied: true }, error: null })
      maybeSingle
        .mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null })
        .mockResolvedValueOnce({ data: activeEntitlement, error: null })
      answer({ id: 'subs_001', status: 'CANCELLED' })
      await applyAbacateWebhook(event(type))
      expect(rpc).toHaveBeenCalledWith('apply_abacatepay_subscription_event', expect.objectContaining({
        p_entitlement_status: 'revoked', p_metadata: expect.objectContaining({ moneyReturned: true }),
      }))
      expect(String(fetchMock.mock.calls[0][0])).toBe('https://api.abacatepay.com/v2/subscriptions/cancel')
    }
  })

  it('does not stretch the grace period on every failed retry', async () => {
    maybeSingle
      .mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null })
      .mockResolvedValueOnce({ data: { ...activeEntitlement, status: 'past_due', grace_period_ends_at: '2099-01-04T00:00:00Z' }, error: null })
    rpc.mockResolvedValueOnce({ data: { applied: true }, error: null })
    await applyAbacateWebhook(event('subscription.payment_failed'))
    expect(rpc).toHaveBeenCalledWith('apply_abacatepay_subscription_event', expect.objectContaining({
      p_entitlement_status: 'past_due', p_grace_period_ends_at: '2099-01-04T00:00:00Z',
    }))
  })

  it('gives the month back when a late renewal is charged after access lapsed', async () => {
    maybeSingle
      .mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null })
      .mockResolvedValueOnce({ data: { ...activeEntitlement, status: 'revoked', revoked_at: '2026-12-10T00:00:00Z' }, error: null })
    answer(apiSubscription())
    rpc.mockResolvedValueOnce({ data: { applied: true }, error: null })
    expect(await applyAbacateWebhook(event('subscription.renewed'))).toEqual({ applied: true })
    expect(rpc).toHaveBeenCalledWith('apply_abacatepay_subscription_event', expect.objectContaining({ p_entitlement_status: 'active' }))
  })

  it('never brings Pro back after the money was returned', async () => {
    maybeSingle
      .mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null })
      .mockResolvedValueOnce({ data: { ...activeEntitlement, status: 'revoked', revoked_at: '2026-12-10T00:00:00Z', metadata: { moneyReturned: true } }, error: null })
    expect(await applyAbacateWebhook(event('subscription.renewed'))).toEqual({ applied: false, reason: 'subscription_refunded' })
    expect(rpc).not.toHaveBeenCalled()

    maybeSingle
      .mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null })
      .mockResolvedValueOnce({ data: { ...activeEntitlement, status: 'revoked', revoked_at: '2026-12-10T00:00:00Z' }, error: null })
    expect(await applyAbacateWebhook(event('subscription.cancelled'))).toEqual({ applied: false, reason: 'subscription_not_active' })
  })

  it('rejects a forged event whose body was changed after signing', () => {
    vi.stubEnv('ABACATEPAY_WEBHOOK_SECRET', 'a'.repeat(40))
    const body = event('subscription.completed')
    const signature = createHmac('sha256', ABACATE_WEBHOOK_HMAC_KEY).update(body).digest('base64')
    expect(verifyAbacateWebhook(body, 'a'.repeat(40), signature)).toBe(true)
    expect(verifyAbacateWebhook(body.replace('subs_001', 'subs_999'), 'a'.repeat(40), signature)).toBe(false)
  })
})

describe('verifySubscription', () => {
  it('accepts only an active subscription at the plan price in the same mode', () => {
    expect(verifySubscription(apiSubscription(), 'live', 'bill_001')).toMatchObject({ id: 'subs_001', devMode: false })
    expect(verifySubscription(apiSubscription({ devMode: true }), 'test')).toMatchObject({ devMode: true })
    expect(verifySubscription(apiSubscription(), 'test')).toBeNull()
    expect(verifySubscription(apiSubscription({ amount: 2989 }), 'live')).toBeNull()
    expect(verifySubscription(apiSubscription({ status: 'PENDING' }), 'live')).toBeNull()
    expect(verifySubscription(null, 'live')).toBeNull()
  })
})

describe('verifyAbacateWebhook', () => {
  it('fails closed without a configured secret', () => {
    vi.stubEnv('ABACATEPAY_WEBHOOK_SECRET', '')
    expect(verifyAbacateWebhook('{}', 'anything', 'sig')).toBe(false)
  })

  it('rejects a secret shorter than 32 characters even when it matches', () => {
    vi.stubEnv('ABACATEPAY_WEBHOOK_SECRET', 'short-secret')
    expect(verifyAbacateWebhook('{}', 'short-secret', null)).toBe(false)
  })

  it('rejects a wrong secret', () => {
    vi.stubEnv('ABACATEPAY_WEBHOOK_SECRET', 'x'.repeat(40))
    expect(verifyAbacateWebhook('{}', 'y'.repeat(40), null)).toBe(false)
  })
  it('needs both the secret and the Abacate Pay signature of the exact body', () => {
    const secret = 's'.repeat(40)
    vi.stubEnv('ABACATEPAY_WEBHOOK_SECRET', secret)
    const body = event('subscription.completed')
    const signature = createHmac('sha256', ABACATE_WEBHOOK_HMAC_KEY).update(body).digest('base64')
    expect(verifyAbacateWebhook(body, secret, signature)).toBe(true)
    expect(verifyAbacateWebhook(body, secret, null)).toBe(false)
    expect(verifyAbacateWebhook(body + ' ', secret, signature)).toBe(false)
    expect(verifyAbacateWebhook(body, null, signature)).toBe(false)
  })
})

describe('isAbacateNotFound', () => {
  it('treats a 404 and a 400 "Product not found" as missing, and nothing else', async () => {
    const { AbacateApiError, isAbacateNotFound } = await import('./abacatePay')
    expect(isAbacateNotFound(new AbacateApiError('whatever', 404))).toBe(true)
    expect(isAbacateNotFound(new AbacateApiError('Product not found', 400))).toBe(true)
    expect(isAbacateNotFound(new AbacateApiError('Invalid price', 400))).toBe(false)
    expect(isAbacateNotFound(new AbacateApiError('Product not found', 401))).toBe(false)
    expect(isAbacateNotFound(new Error('Product not found'))).toBe(false)
  })
})
