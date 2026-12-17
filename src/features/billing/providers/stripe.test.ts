import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type Stripe from 'stripe'

const { createAdminClient, maybeSingle, rpc, update, insert, subscriptions, charges, sessions, portal } = vi.hoisted(() => ({
  createAdminClient: vi.fn(),
  maybeSingle: vi.fn(),
  rpc: vi.fn(),
  update: vi.fn(),
  insert: vi.fn(),
  subscriptions: { retrieve: vi.fn(), cancel: vi.fn(), update: vi.fn() },
  charges: { retrieve: vi.fn() },
  sessions: { create: vi.fn(), retrieve: vi.fn() },
  portal: {
    configurations: { list: vi.fn(), create: vi.fn() },
    sessions: { create: vi.fn() },
  },
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createAdminClient }))
vi.mock('@/features/security/lib/security', () => ({ recordSecurityEvent: vi.fn().mockResolvedValue(undefined) }))
// Real Stripe class (signature checks, error types), with the network calls replaced.
vi.mock('stripe', async importOriginal => {
  const Real = (await importOriginal<typeof import('stripe')>()).default
  class FakeStripe extends Real {
    constructor(key: string, config?: Stripe.StripeConfig) {
      super(key, config)
      Object.assign(this, { subscriptions, charges, checkout: { sessions }, billingPortal: portal })
    }
  }
  return { default: FakeStripe }
})

import RealStripe from 'stripe'
import { applyStripeWebhook, createBillingPortalSession, isStripePortalUrl, verifyStripeWebhook, verifySubscription } from './stripe'

const PERIOD_END = 1_799_000_000 // a date in 2027

function price(overrides: Record<string, unknown> = {}) {
  return {
    id: 'price_1', active: true, type: 'recurring', currency: 'brl', unit_amount: 2990, livemode: true,
    recurring: { interval: 'month', interval_count: 1 }, ...overrides,
  }
}

function apiSubscription(overrides: Record<string, unknown> = {}, priceOverrides: Record<string, unknown> = {}) {
  return {
    id: 'sub_001', status: 'active', livemode: true, customer: 'cus_001', created: 1_796_000_000,
    items: { data: [{ quantity: 1, current_period_end: PERIOD_END, price: price(priceOverrides) }] },
    ...overrides,
  } as unknown as Stripe.Subscription
}

function event(type: string, object: Record<string, unknown>, livemode = true) {
  return { id: `evt_${type}`, type, livemode, data: { object } } as unknown as Stripe.Event
}

const completed = () => event('checkout.session.completed', {
  id: 'cs_001', mode: 'subscription', subscription: 'sub_001', customer: 'cus_001',
})
const invoice = (type: string, extra: Record<string, unknown> = {}) => event(type, {
  id: 'in_002', customer: 'cus_001', billing_reason: 'subscription_cycle',
  parent: { subscription_details: { subscription: 'sub_001' } }, ...extra,
})
const entitlement = (overrides: Record<string, unknown> = {}) => ({
  data: {
    status: 'active', revoked_at: null, grace_period_ends_at: null, metadata: {},
    current_period_end: new Date(Date.now() + 10 * 86_400_000).toISOString(), ...overrides,
  },
  error: null,
})
const linked = { data: { user_id: 'member-1', provider_subscription_id: 'sub_001' }, error: null }

let historyRows: unknown[] = []

beforeEach(() => {
  vi.stubEnv('STRIPE_SECRET_KEY', 'sk_live_unit_test_key')
  vi.stubEnv('STRIPE_WEBHOOK_SECRET', 'whsec_unit_test_secret')
  for (const fn of [subscriptions.retrieve, subscriptions.cancel, subscriptions.update, charges.retrieve, sessions.create, sessions.retrieve, portal.configurations.list, portal.configurations.create, portal.sessions.create]) fn.mockReset()
  maybeSingle.mockReset().mockResolvedValue({ data: null, error: null })
  rpc.mockReset().mockResolvedValue({ data: { applied: true }, error: null })
  insert.mockReset().mockResolvedValue({ error: null })
  historyRows = []
  const updateChain: { eq: () => unknown; then: (resolve: (value: { error: null }) => unknown) => unknown } = {
    eq: () => updateChain,
    then: resolve => resolve({ error: null }),
  }
  update.mockReset().mockReturnValue(updateChain)
  createAdminClient.mockReset().mockReturnValue({
    from: vi.fn(() => {
      const query: Record<string, unknown> = {
        select: () => query, eq: () => query, in: () => query, gte: () => query, order: () => query,
        limit: () => Promise.resolve({ data: historyRows, error: null }),
        maybeSingle, update, insert,
      }
      return query
    }),
    rpc,
  })
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('first payment (checkout.session.completed)', () => {
  it('ignores a checkout this server never opened', async () => {
    expect(await applyStripeWebhook(completed(), '{}')).toEqual({ applied: false, reason: 'checkout_not_ours' })
    expect(subscriptions.retrieve).not.toHaveBeenCalled()
    expect(rpc).not.toHaveBeenCalled()
  })

  it.each([
    ['a subscription that is not active yet', { status: 'incomplete' }, {}],
    ['a lower price', {}, { unit_amount: 100 }],
    ['a yearly price', {}, { recurring: { interval: 'year', interval_count: 1 } }],
    ['a test-mode subscription on a live key', { livemode: false }, {}],
    ['another customer', { customer: 'cus_other' }, {}],
  ])('does not unlock Pro for %s', async (_label, overrides, priceOverrides) => {
    maybeSingle.mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null })
    subscriptions.retrieve.mockResolvedValueOnce(apiSubscription(overrides, priceOverrides))
    expect(await applyStripeWebhook(completed(), '{}')).toEqual({ applied: false, reason: 'payment_not_confirmed' })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('grants Pro to the user who opened the checkout, until the paid period ends', async () => {
    maybeSingle
      .mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null }) // checkout row
      .mockResolvedValueOnce({ data: null, error: null }) // no earlier link
      .mockResolvedValueOnce({ data: null, error: null }) // no entitlement yet
    subscriptions.retrieve.mockResolvedValueOnce(apiSubscription())

    expect(await applyStripeWebhook(completed(), '{}')).toEqual({ applied: true })
    expect(subscriptions.retrieve).toHaveBeenCalledWith('sub_001')
    expect(rpc).toHaveBeenCalledExactlyOnceWith('apply_stripe_subscription_event', expect.objectContaining({
      p_user_id: 'member-1',
      p_entitlement_status: 'active',
      p_provider_subscription_id: 'sub_001',
      p_provider_checkout_id: 'cs_001',
      p_current_period_end: new Date(PERIOD_END * 1000).toISOString(),
      p_metadata: expect.objectContaining({ devMode: false }),
    }))
  })
})

describe('events that never unlock Pro', () => {
  it('ignores a test event on a live deployment', async () => {
    expect(await applyStripeWebhook(event('checkout.session.completed', {}, false), '{}')).toEqual({
      applied: false, reason: 'environment_mismatch',
    })
    expect(createAdminClient).not.toHaveBeenCalled()
  })

  it('ignores a live event on a test deployment', async () => {
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_unit_test_key')
    expect(await applyStripeWebhook(invoice('invoice.paid'), '{}')).toEqual({ applied: false, reason: 'environment_mismatch' })
  })

  it('fails without a secret key', async () => {
    vi.stubEnv('STRIPE_SECRET_KEY', '')
    await expect(applyStripeWebhook(completed(), '{}')).rejects.toThrow('STRIPE_SECRET_KEY')
  })
})

describe('renewals and cancellations', () => {
  it('requires a link made by this server', async () => {
    expect(await applyStripeWebhook(invoice('invoice.paid'), '{}')).toEqual({ applied: false, reason: 'subscription_not_linked' })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('moves the paid period forward only when Stripe confirms', async () => {
    maybeSingle.mockResolvedValueOnce(linked).mockResolvedValueOnce(entitlement())
    subscriptions.retrieve.mockResolvedValueOnce(apiSubscription({ status: 'past_due' }))
    expect(await applyStripeWebhook(invoice('invoice.paid'), '{}')).toEqual({ applied: false, reason: 'payment_not_confirmed' })

    maybeSingle.mockResolvedValueOnce(linked).mockResolvedValueOnce(entitlement())
    subscriptions.retrieve.mockResolvedValueOnce(apiSubscription())
    expect(await applyStripeWebhook(invoice('invoice.paid'), '{}')).toEqual({ applied: true })
    expect(rpc).toHaveBeenCalledWith('apply_stripe_subscription_event', expect.objectContaining({
      p_entitlement_status: 'active',
      p_current_period_end: new Date(PERIOD_END * 1000).toISOString(),
    }))
  })

  it('leaves the first invoice to the checkout event', async () => {
    expect(await applyStripeWebhook(invoice('invoice.paid', { billing_reason: 'subscription_create' }), '{}'))
      .toEqual({ applied: false, reason: 'first_payment_via_checkout' })
  })

  it('keeps the paid month when the member cancels for the next cycle', async () => {
    maybeSingle.mockResolvedValueOnce(linked).mockResolvedValueOnce(entitlement())
    const result = await applyStripeWebhook(event('customer.subscription.updated', {
      id: 'sub_001', customer: 'cus_001', cancel_at_period_end: true, cancel_at: null,
    }), '{}')
    expect(result).toEqual({ applied: true, cancelAtPeriodEnd: true })
    expect(rpc).toHaveBeenCalledWith('apply_stripe_subscription_event', expect.objectContaining({ p_entitlement_status: null }))
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ metadata: { cancelAtPeriodEnd: true } }))
  })

  it('keeps the paid month when the subscription ends while that month is still running', async () => {
    maybeSingle.mockResolvedValueOnce(linked).mockResolvedValueOnce(entitlement())
    const result = await applyStripeWebhook(event('customer.subscription.deleted', { id: 'sub_001', customer: 'cus_001' }), '{}')
    expect(result).toEqual({ applied: true, cancelAtPeriodEnd: true })
    expect(rpc).toHaveBeenCalledWith('apply_stripe_subscription_event', expect.objectContaining({ p_entitlement_status: null }))
  })

  it('ends access at once when the subscription ends with no paid month left', async () => {
    maybeSingle.mockResolvedValueOnce(linked)
      .mockResolvedValueOnce(entitlement({ current_period_end: new Date(Date.now() - 86_400_000).toISOString() }))
    await applyStripeWebhook(event('customer.subscription.deleted', { id: 'sub_001', customer: 'cus_001' }), '{}')
    expect(rpc).toHaveBeenCalledWith('apply_stripe_subscription_event', expect.objectContaining({ p_entitlement_status: 'revoked' }))
  })
})

describe('attempts to get Pro or charge twice', () => {
  it('stops a second subscription for someone already Pro instead of charging twice', async () => {
    maybeSingle
      .mockResolvedValueOnce({ data: { user_id: 'member-1' }, error: null })
      .mockResolvedValueOnce({ data: { provider_subscription_id: 'sub_first' }, error: null })
      .mockResolvedValueOnce(entitlement())
    subscriptions.retrieve.mockResolvedValueOnce(apiSubscription())
    expect(await applyStripeWebhook(completed(), '{}')).toEqual({ applied: false, reason: 'duplicate_subscription' })
    expect(subscriptions.cancel).toHaveBeenCalledWith('sub_001')
    expect(rpc).not.toHaveBeenCalled()
  })

  it('ends access and stops future charges after a full refund', async () => {
    maybeSingle.mockResolvedValueOnce(linked).mockResolvedValueOnce(entitlement())
    await applyStripeWebhook(event('charge.refunded', { id: 'ch_1', customer: 'cus_001', refunded: true }), '{}')
    expect(rpc).toHaveBeenCalledWith('apply_stripe_subscription_event', expect.objectContaining({
      p_entitlement_status: 'revoked',
      p_metadata: expect.objectContaining({ moneyReturned: true }),
    }))
    expect(subscriptions.cancel).toHaveBeenCalledWith('sub_001')
  })

  it('keeps Pro after a partial refund', async () => {
    expect(await applyStripeWebhook(event('charge.refunded', { id: 'ch_1', customer: 'cus_001', refunded: false }), '{}'))
      .toEqual({ applied: false, reason: 'partial_refund' })
  })

  it('ends access after a chargeback', async () => {
    charges.retrieve.mockResolvedValueOnce({ id: 'ch_1', customer: 'cus_001' })
    maybeSingle.mockResolvedValueOnce(linked).mockResolvedValueOnce(entitlement())
    await applyStripeWebhook(event('charge.dispute.created', { id: 'dp_1', charge: 'ch_1' }), '{}')
    expect(rpc).toHaveBeenCalledWith('apply_stripe_subscription_event', expect.objectContaining({ p_entitlement_status: 'revoked' }))
    expect(subscriptions.cancel).toHaveBeenCalledWith('sub_001')
  })

  it('does not stretch the grace period on every failed retry', async () => {
    const graceEnd = new Date(Date.now() + 86_400_000).toISOString()
    maybeSingle.mockResolvedValueOnce(linked).mockResolvedValueOnce(entitlement({ status: 'past_due', grace_period_ends_at: graceEnd }))
    await applyStripeWebhook(invoice('invoice.payment_failed'), '{}')
    expect(rpc).toHaveBeenCalledWith('apply_stripe_subscription_event', expect.objectContaining({
      p_entitlement_status: 'past_due', p_grace_period_ends_at: graceEnd,
    }))
  })

  it('gives the month back when a late renewal is charged after access lapsed', async () => {
    maybeSingle.mockResolvedValueOnce(linked).mockResolvedValueOnce(entitlement({ status: 'revoked', revoked_at: '2026-12-01T00:00:00Z' }))
    subscriptions.retrieve.mockResolvedValueOnce(apiSubscription())
    expect(await applyStripeWebhook(invoice('invoice.paid'), '{}')).toEqual({ applied: true })
    expect(rpc).toHaveBeenCalledWith('apply_stripe_subscription_event', expect.objectContaining({ p_entitlement_status: 'active' }))
  })

  it('never brings Pro back after the money was returned', async () => {
    historyRows = [{ event_id: 'evt_refund' }]
    maybeSingle.mockResolvedValueOnce(linked).mockResolvedValueOnce(entitlement({ status: 'revoked', revoked_at: '2026-12-01T00:00:00Z' }))
    expect(await applyStripeWebhook(invoice('invoice.paid'), '{}')).toEqual({ applied: false, reason: 'subscription_refunded' })
    expect(rpc).not.toHaveBeenCalled()
  })
})

describe('verifySubscription', () => {
  it('accepts only an active subscription for one Pro at the plan price in the same mode', () => {
    expect(verifySubscription(apiSubscription(), 'live')?.id).toBe('sub_001')
    expect(verifySubscription(apiSubscription(), 'test')).toBeNull()
    expect(verifySubscription(apiSubscription({ status: 'trialing' }), 'live')).toBeNull()
    expect(verifySubscription(apiSubscription({}, { currency: 'usd' }), 'live')).toBeNull()
    expect(verifySubscription(apiSubscription({ items: { data: [] } }), 'live')).toBeNull()
  })
})

describe('verifyStripeWebhook', () => {
  const body = JSON.stringify({ id: 'evt_1', object: 'event', type: 'invoice.paid', livemode: true, data: { object: {} } })
  const sign = (payload: string, secret = 'whsec_unit_test_secret') =>
    RealStripe.webhooks.generateTestHeaderString({ payload, secret })

  it('accepts the exact body signed with this site secret', () => {
    expect(verifyStripeWebhook(body, sign(body))?.id).toBe('evt_1')
  })

  it('rejects a body changed after signing, a wrong secret, or no signature', () => {
    expect(verifyStripeWebhook(body.replace('evt_1', 'evt_2'), sign(body))).toBeNull()
    expect(verifyStripeWebhook(body, sign(body, 'whsec_other'))).toBeNull()
    expect(verifyStripeWebhook(body, null)).toBeNull()
  })

  it('fails closed without a configured secret', () => {
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', '')
    expect(verifyStripeWebhook(body, sign(body))).toBeNull()
  })
})

describe('customer portal (change card, invoices, cancel)', () => {
  it('opens nothing for an account with no Stripe customer', async () => {
    maybeSingle.mockResolvedValueOnce({ data: null, error: null })
    await expect(createBillingPortalSession({ userId: 'member-1', returnUrl: 'https://kivoraenglish.com.br/settings' })).resolves.toBeNull()
    expect(portal.sessions.create).not.toHaveBeenCalled()
  })

  it('creates the portal once with only card, invoices and end-of-month cancel, then opens it', async () => {
    maybeSingle.mockResolvedValue({ data: { provider_customer_id: 'cus_001' }, error: null })
    portal.configurations.list.mockResolvedValue({ data: [] })
    portal.configurations.create.mockResolvedValueOnce({ id: 'bpc_1' })
    portal.sessions.create.mockResolvedValue({ url: 'https://billing.stripe.com/p/session/test_1', livemode: true })

    const url = await createBillingPortalSession({ userId: 'member-1', returnUrl: 'https://kivoraenglish.com.br/settings' })
    expect(url).toBe('https://billing.stripe.com/p/session/test_1')
    const features = portal.configurations.create.mock.calls[0][0].features
    expect(features.subscription_update.enabled).toBe(false)
    expect(features.subscription_cancel).toMatchObject({ enabled: true, mode: 'at_period_end' })
    expect(features.payment_method_update.enabled).toBe(true)
    expect(portal.sessions.create).toHaveBeenCalledWith(expect.objectContaining({ customer: 'cus_001', configuration: 'bpc_1' }))

    // Second open reuses the same portal settings.
    await createBillingPortalSession({ userId: 'member-1', returnUrl: 'https://kivoraenglish.com.br/settings' })
    expect(portal.configurations.create).toHaveBeenCalledTimes(1)
  })

  it('refuses a portal link that is not Stripe\'s own page', async () => {
    expect(isStripePortalUrl('https://billing.stripe.com/p/session/x')).toBe(true)
    expect(isStripePortalUrl('https://billing.stripe.com.evil.example/p')).toBe(false)
    expect(isStripePortalUrl('http://billing.stripe.com/p')).toBe(false)
    expect(isStripePortalUrl(null)).toBe(false)
  })
})
