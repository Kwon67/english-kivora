import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PURCHASE_ACCEPTANCE } from '@/lib/legalVersions'

const { checkout, redirect } = vi.hoisted(() => ({ checkout: vi.fn(), redirect: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/features/security/lib/security', () => ({ consumeRateLimit: async () => ({ allowed: true }) }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({
    data: { user: { id: 'member', email: 'member@example.org', user_metadata: { role: 'admin', pro: true } } },
  }) } }),
}))
vi.mock('@/features/billing/lib/proGate', () => ({ getProAccess: async () => ({ pro: false }) }))
vi.mock('@/features/billing/providers/stripe', () => ({ billingIsConfigured: () => true, createProCheckout: checkout }))
import { startProCheckoutAction } from './billing-actions'

describe('subscription request', () => {
  beforeEach(() => vi.clearAllMocks())
  it.each(['', 'on', '1.0/1.0'])('requires current terms and privacy notice (%s)', async version => {
    const form = new FormData()
    if (version) form.set('accept', version)
    expect((await startProCheckoutAction(form)).error).toBeTruthy()
    expect(checkout).not.toHaveBeenCalled()
  })

  it('only uses the authenticated identity and server price and return URL', async () => {
    const form = new FormData()
    form.set('accept', PURCHASE_ACCEPTANCE)
    form.set('userId', 'other')
    form.set('price', '0')
    form.set('siteUrl', 'https://invalid.example')
    checkout.mockResolvedValue({ url: 'https://checkout.stripe.com/c/pay/example' })
    await startProCheckoutAction(form)
    expect(checkout).toHaveBeenCalledWith({
      userId: 'member', email: 'member@example.org', siteUrl: expect.not.stringContaining('invalid.example'),
    })
    expect(redirect).toHaveBeenCalledWith('https://checkout.stripe.com/c/pay/example')
  })
})
