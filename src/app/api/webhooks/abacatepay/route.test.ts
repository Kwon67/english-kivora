import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { applyAbacateWebhook, recordSecurityEvent } = vi.hoisted(() => ({
  applyAbacateWebhook: vi.fn(),
  recordSecurityEvent: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createAdminClient: () => null }))
vi.mock('@/lib/rateLimit', () => ({ rateLimitRequest: () => null }))
vi.mock('@/features/security/lib/security', () => ({ recordSecurityEvent, getRequestIp: () => '203.0.113.9' }))
vi.mock('@/features/billing/providers/abacatePay', async importOriginal => ({
  ...(await importOriginal<typeof import('@/features/billing/providers/abacatePay')>()),
  applyAbacateWebhook,
}))

import { createHmac } from 'crypto'
import { ABACATE_WEBHOOK_HMAC_KEY } from '@/features/billing/providers/abacatePay'
import { POST } from './route'

const SECRET = 'k'.repeat(48)
const body = JSON.stringify({ id: 'evt_1', event: 'subscription.completed', apiVersion: 2, devMode: false, data: {} })
const sign = (value: string) => createHmac('sha256', ABACATE_WEBHOOK_HMAC_KEY).update(value).digest('base64')

function post(headers: Record<string, string>, query = '') {
  return POST(new Request(`https://kivora.test/api/webhooks/abacatepay${query}`, { method: 'POST', body, headers }))
}

beforeEach(() => {
  vi.stubEnv('ABACATEPAY_WEBHOOK_SECRET', SECRET)
  applyAbacateWebhook.mockReset().mockResolvedValue({ applied: true })
  recordSecurityEvent.mockReset()
})
afterEach(() => vi.unstubAllEnvs())

describe('Abacate Pay webhook route', () => {
  it('answers 401 to a fake webhook without the secret, and applies nothing', async () => {
    const response = await post({ 'x-webhook-signature': sign(body) })
    expect(response.status).toBe(401)
    expect(applyAbacateWebhook).not.toHaveBeenCalled()
    expect(recordSecurityEvent).toHaveBeenCalledOnce()
  })

  it('answers 401 to the right secret with a forged signature', async () => {
    const response = await post({ 'x-webhook-secret': SECRET, 'x-webhook-signature': sign(body + 'x') })
    expect(response.status).toBe(401)
    expect(applyAbacateWebhook).not.toHaveBeenCalled()
  })

  it('accepts the secret in the header with a valid signature', async () => {
    const response = await post({ 'x-webhook-secret': SECRET, 'x-webhook-signature': sign(body) })
    expect(response.status).toBe(200)
    expect(applyAbacateWebhook).toHaveBeenCalledExactlyOnceWith(body)
  })

  it('still accepts the secret in the URL', async () => {
    const response = await post({ 'x-webhook-signature': sign(body) }, `?webhookSecret=${SECRET}`)
    expect(response.status).toBe(200)
  })
})
