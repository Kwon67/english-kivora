import { beforeEach, describe, expect, it, vi } from 'vitest'

const { applyStripeWebhook, verifyStripeWebhook, recordSecurityEvent } = vi.hoisted(() => ({
  applyStripeWebhook: vi.fn(),
  verifyStripeWebhook: vi.fn(),
  recordSecurityEvent: vi.fn(),
}))

vi.mock('@/features/billing/providers/stripe', () => ({ applyStripeWebhook, verifyStripeWebhook }))
vi.mock('@/features/security/lib/security', () => ({ recordSecurityEvent, getRequestIp: () => '203.0.113.1' }))
vi.mock('@/lib/rateLimit', () => ({ rateLimitRequest: () => null }))

import { POST } from './route'

const request = (body: string, headers: Record<string, string> = {}) =>
  new Request('https://kivoraenglish.com.br/api/webhooks/stripe', { method: 'POST', body, headers })

beforeEach(() => {
  applyStripeWebhook.mockReset()
  verifyStripeWebhook.mockReset()
  recordSecurityEvent.mockReset().mockResolvedValue(undefined)
})

describe('POST /api/webhooks/stripe', () => {
  it('rejects an unsigned or badly signed event and records it', async () => {
    verifyStripeWebhook.mockReturnValueOnce(null)
    const response = await POST(request('{}', { 'stripe-signature': 't=1,v1=bad' }))
    expect(response.status).toBe(401)
    expect(verifyStripeWebhook).toHaveBeenCalledWith('{}', 't=1,v1=bad')
    expect(recordSecurityEvent).toHaveBeenCalledWith(expect.objectContaining({ eventType: 'stripe_webhook_signature_invalid' }))
    expect(applyStripeWebhook).not.toHaveBeenCalled()
  })

  it('applies a verified event with its exact body', async () => {
    const event = { id: 'evt_1' }
    verifyStripeWebhook.mockReturnValueOnce(event)
    applyStripeWebhook.mockResolvedValueOnce({ applied: true })
    const response = await POST(request('{"id":"evt_1"}', { 'stripe-signature': 'sig' }))
    expect(response.status).toBe(200)
    expect(applyStripeWebhook).toHaveBeenCalledWith(event, '{"id":"evt_1"}')
  })

  it('refuses a body that is too large', async () => {
    const response = await POST(request('x'.repeat(300 * 1024)))
    expect(response.status).toBe(413)
  })

  it('answers 500 so Stripe retries when processing fails', async () => {
    verifyStripeWebhook.mockReturnValueOnce({ id: 'evt_1' })
    applyStripeWebhook.mockRejectedValueOnce(new Error('db down'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const response = await POST(request('{}', { 'stripe-signature': 'sig' }))
    expect(response.status).toBe(500)
  })
})
