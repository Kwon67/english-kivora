import { NextResponse } from 'next/server'
import { applyStripeWebhook, verifyStripeWebhook } from '@/features/billing/providers/stripe'
import { getRequestIp, recordSecurityEvent } from '@/features/security/lib/security'
import { rateLimitRequest } from '@/lib/rateLimit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_WEBHOOK_BYTES = 256 * 1024

export async function POST(request: Request) {
  const limited = rateLimitRequest(request, {
    keyPrefix: 'webhook:stripe',
    limit: 120,
    windowMs: 60_000,
  })
  if (limited) return limited

  const contentLength = Number(request.headers.get('content-length') || 0)
  if (Number.isFinite(contentLength) && contentLength > MAX_WEBHOOK_BYTES) {
    return NextResponse.json({ error: 'Payload too large' }, { status: 413 })
  }

  // The signature covers the exact bytes Stripe sent, so the body is read as raw text.
  const reader = request.body?.getReader()
  if (!reader) return NextResponse.json({ error: 'Missing body' }, { status: 400 })
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > MAX_WEBHOOK_BYTES) {
      await reader.cancel()
      return NextResponse.json({ error: 'Payload too large' }, { status: 413 })
    }
    chunks.push(value)
  }
  const rawBody = Buffer.concat(chunks).toString('utf8')

  const event = verifyStripeWebhook(rawBody, request.headers.get('stripe-signature'))
  if (!event) {
    await recordSecurityEvent({
      eventType: 'stripe_webhook_signature_invalid',
      severity: 'critical',
      ipAddress: getRequestIp(request),
      route: '/api/webhooks/stripe',
    })
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    await applyStripeWebhook(event, rawBody)
    return NextResponse.json({ received: true })
  } catch {
    console.error('Stripe webhook processing failed')
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
  }
}
