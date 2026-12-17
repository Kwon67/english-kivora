import 'server-only'

import { createHash, randomUUID } from 'crypto'
import { createAdminClient } from '@/lib/supabase/server'
import { getNextBillingPeriod } from '@/features/billing/lib/billingCycle'
import { PRO_PLAN } from '@/features/billing/lib/proPlan'
import { entitlementIsActive } from '@/features/billing/lib/proAccess'
import { recordSecurityEvent } from '@/features/security/lib/security'
import { verifyAbacateHmac } from './abacateSignature'

const ABACATE_API_URL = 'https://api.abacatepay.com/v2'

/**
 * Abacate Pay signs every webhook with this key. It is public and the same for every account
 * (docs.abacatepay.com, "Segurança dos webhooks"); what proves the call is ours is the secret.
 */
export const ABACATE_WEBHOOK_HMAC_KEY =
  't9dXRhHHo3yDEj5pVDYz0frf7q6bMKyMRmxxCPIPp3RCplBfXRxqlC6ZpiWmOqj4L63qEaeUOtrCI8P0VMUgo6iIga2ri9ogaHFs0WIIywSMg0q7RmBfybe1E5XJcfC4IW3alNqym0tXoAKkzvfEjZxV6bE0oG2zJrNNYmUCKZyV0KZ3JS8Votf9EAWWYdiDkMkpbMdPggfh1EqHlVkMiTady6jOR3hyzGEHrIz2Ret0xHKMbiqkr9HS1JhNHDX9'

type JsonRecord = Record<string, unknown>

type BillingEventRpc = {
  rpc(name: 'apply_abacatepay_subscription_event', args: {
    p_event_id: string
    p_event_type: string
    p_payload_hash: string
    p_user_id: string | null
    p_provider_customer_id: string | null
    p_provider_checkout_id: string | null
    p_provider_subscription_id: string | null
    p_entitlement_status: string | null
    p_current_period_end: string | null
    p_grace_period_ends_at: string | null
    p_source_reference_hash: string | null
    p_metadata: JsonRecord
  }): Promise<{ data: unknown; error: { message?: string } | null }>
}

export class AbacateApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

/** Abacate Pay answers a missing record with 404, or with 400 and a "not found" message. */
export function isAbacateNotFound(error: unknown) {
  if (!(error instanceof AbacateApiError)) return false
  if (error.status === 404) return true
  return error.status === 400 && /not found|não encontrad/i.test(error.message)
}

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function stringField(record: JsonRecord | null, key: string) {
  const value = record?.[key]
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function numberField(record: JsonRecord | null, key: string) {
  const value = record?.[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function recordField(record: JsonRecord | null, key: string) {
  const value = record?.[key]
  return isRecord(value) ? value : null
}

function sha256(value: string) {
  return createHash('sha256').update(value).digest('hex')
}

/** Test keys start with abc_dev_, live keys with abc_prod_. Anything else is treated as missing. */
export function abacateKeyMode(): 'test' | 'live' | null {
  const key = process.env.ABACATEPAY_API_KEY?.trim()
  if (!key) return null
  if (key.startsWith('abc_dev_')) return 'test'
  if (key.startsWith('abc_prod_')) return 'live'
  return null
}

export function billingIsConfigured() {
  return abacateKeyMode() !== null
}

async function abacateRequest(
  path: string,
  { method = 'GET', query, body }: { method?: 'GET' | 'POST'; query?: Record<string, string>; body?: JsonRecord } = {},
): Promise<unknown> {
  const apiKey = process.env.ABACATEPAY_API_KEY?.trim()
  if (!apiKey || !abacateKeyMode()) throw new AbacateApiError('ABACATEPAY_API_KEY ausente ou inválida', 503)

  const url = new URL(`${ABACATE_API_URL}${path}`)
  for (const [key, value] of Object.entries(query || {})) url.searchParams.set(key, value)

  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12_000),
    cache: 'no-store',
  })
  const payload = await response.json().catch(() => null) as { data?: unknown; error?: string | null; success?: boolean } | null
  if (!response.ok || !payload || payload.success === false || payload.error) {
    throw new AbacateApiError(payload?.error || `AbacatePay respondeu com HTTP ${response.status}.`, response.status)
  }
  return payload.data
}

export function verifyAbacateWebhook(rawBody: string, receivedSecret: string | null, signature: string | null) {
  const expectedSecret = process.env.ABACATEPAY_WEBHOOK_SECRET?.trim() || null
  // A secret shorter than Abacate Pay's minimum is a misconfiguration, never a pass.
  if (!expectedSecret || expectedSecret.length < 32) return false
  const publicKey = process.env.ABACATEPAY_WEBHOOK_PUBLIC_KEY?.trim() || ABACATE_WEBHOOK_HMAC_KEY
  return verifyAbacateHmac({ rawBody, secretFromUrl: receivedSecret, signature, expectedSecret, publicKey })
}

export async function cancelAbacateSubscription(subscriptionId: string) {
  await abacateRequest('/subscriptions/cancel', { method: 'POST', body: { id: subscriptionId } })
}

// ---------------------------------------------------------------------------
// Product and checkout
// ---------------------------------------------------------------------------

let productIdPromise: Promise<string> | null = null

function productMatchesPlan(product: JsonRecord | null) {
  const mode = abacateKeyMode()
  return Boolean(
    product &&
    stringField(product, 'id') &&
    numberField(product, 'price') === PRO_PLAN.priceCents &&
    stringField(product, 'cycle') === PRO_PLAN.cycle &&
    stringField(product, 'status') === 'ACTIVE' &&
    product.devMode === (mode === 'test'),
  )
}

async function resolveProProduct(): Promise<string> {
  const configuredId = process.env.ABACATEPAY_PRO_PRODUCT_ID?.trim()
  if (configuredId) {
    const product = await abacateRequest('/products/get', { query: { id: configuredId } })
    if (!isRecord(product) || !productMatchesPlan(product)) {
      throw new Error('O produto Pro configurado não é a mensalidade de R$ 29,90.')
    }
    return configuredId
  }

  let product: unknown = null
  try {
    product = await abacateRequest('/products/get', { query: { externalId: PRO_PLAN.productExternalId } })
  } catch (error) {
    if (!isAbacateNotFound(error)) throw error
  }
  if (!product) {
    product = await abacateRequest('/products/create', {
      method: 'POST',
      body: {
        externalId: PRO_PLAN.productExternalId,
        name: PRO_PLAN.name,
        description: 'Assinatura mensal do Kivora Pro: tutor de IA e Blitz com IA.',
        price: PRO_PLAN.priceCents,
        currency: 'BRL',
        cycle: PRO_PLAN.cycle,
      },
    })
  }
  if (!isRecord(product) || !productMatchesPlan(product)) {
    throw new Error('O produto Pro no Abacate Pay não confere com a mensalidade de R$ 29,90.')
  }
  return stringField(product, 'id')!
}

function ensureProProduct() {
  productIdPromise ??= resolveProProduct().catch(error => {
    productIdPromise = null
    throw error
  })
  return productIdPromise
}

function checkoutMethods() {
  const methods = (process.env.ABACATEPAY_PRO_METHODS || 'CARD')
    .split(',')
    .map(method => method.trim().toUpperCase())
    .filter(method => method === 'CARD' || method === 'PIX')
  return methods.length ? Array.from(new Set(methods)) : ['CARD']
}

export function isAbacateCheckoutUrl(value: string | null) {
  if (!value) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && (url.hostname === 'abacatepay.com' || url.hostname.endsWith('.abacatepay.com'))
  } catch {
    return false
  }
}

/**
 * Opens an Abacate Pay subscription checkout for this user and remembers, on the server, which
 * user it belongs to. That record is the only way a later payment finds its user.
 */
export async function createProCheckout({ userId, siteUrl }: { userId: string; siteUrl: string }) {
  const mode = abacateKeyMode()
  if (!mode) throw new AbacateApiError('ABACATEPAY_API_KEY ausente ou inválida', 503)
  const admin = createAdminClient()
  if (!admin) throw new Error('SUPABASE_SERVICE_ROLE_KEY ausente')

  const productId = await ensureProProduct()
  const reference = randomUUID()
  const externalId = `kivora-pro:${reference}`
  const checkout = await abacateRequest('/subscriptions/create', {
    method: 'POST',
    body: {
      items: [{ id: productId, quantity: 1 }],
      methods: checkoutMethods(),
      externalId,
      returnUrl: `${siteUrl}/pro`,
      completionUrl: `${siteUrl}/pro?checkout=retorno`,
      metadata: { kivoraReference: reference },
    },
  })
  if (!isRecord(checkout)) throw new Error('Resposta de checkout inválida')

  const checkoutId = stringField(checkout, 'id')
  const url = stringField(checkout, 'url')
  if (!checkoutId?.startsWith('bill_') || !isAbacateCheckoutUrl(url) || checkout.devMode !== (mode === 'test')) {
    throw new Error('O checkout criado não confere.')
  }
  const amount = numberField(checkout, 'amount')
  if (amount !== null && amount < PRO_PLAN.priceCents) throw new Error('O checkout criado tem valor abaixo do plano.')

  const { error } = await admin.from('billing_checkout_sessions').insert({
    provider: 'abacatepay',
    provider_checkout_id: checkoutId,
    user_id: userId,
    status: 'pending',
    metadata: { reference, externalId, devMode: mode === 'test', amount: amount ?? PRO_PLAN.priceCents },
  })
  if (error) throw new Error('Não foi possível registrar o checkout.')
  return { url: url!, checkoutId }
}

// ---------------------------------------------------------------------------
// Payment proof
// ---------------------------------------------------------------------------

type VerifiedSubscription = {
  id: string
  checkoutId: string | null
  customerId: string | null
  createdAt: string | null
  devMode: boolean
}

export function verifySubscription(
  subscription: unknown,
  mode: 'test' | 'live',
  expectedCheckoutId?: string | null,
): VerifiedSubscription | null {
  if (!isRecord(subscription)) return null
  const id = stringField(subscription, 'id')
  const checkoutId = stringField(subscription, 'checkoutId')
  const amount = numberField(subscription, 'amount')
  if (!id?.startsWith('subs_')) return null
  if (stringField(subscription, 'status') !== 'ACTIVE') return null
  if (amount === null || amount < PRO_PLAN.priceCents) return null
  if (subscription.devMode !== (mode === 'test')) return null
  if (expectedCheckoutId && checkoutId !== expectedCheckoutId) return null
  return {
    id,
    checkoutId,
    customerId: stringField(subscription, 'customerId'),
    createdAt: stringField(subscription, 'createdAt'),
    devMode: mode === 'test',
  }
}

/** Asks Abacate Pay itself whether this subscription is paid. Webhook bodies alone are never trusted. */
async function fetchActiveSubscription(subscriptionId: string, expectedCheckoutId?: string | null) {
  const mode = abacateKeyMode()
  if (!mode) throw new AbacateApiError('ABACATEPAY_API_KEY ausente ou inválida', 503)
  const subscription = await abacateRequest('/subscriptions/get', { query: { id: subscriptionId } })
  return verifySubscription(subscription, mode, expectedCheckoutId)
}

async function grantPro(input: {
  eventId: string
  eventType: string
  payloadHash: string
  userId: string
  subscription: VerifiedSubscription
  checkoutId: string | null
  paidAt: string
}) {
  const admin = createAdminClient()
  if (!admin) throw new Error('SUPABASE_SERVICE_ROLE_KEY ausente')

  // A second subscription for someone who is already Pro (two tabs, two payments) would charge
  // twice a month and replace the link to the first one, which then could never be cancelled
  // from the site. Keep the first, stop the second at Abacate Pay, and flag it for a refund.
  const [{ data: existingLink }, { data: existingEntitlement }] = await Promise.all([
    admin.from('billing_provider_links').select('provider_subscription_id')
      .eq('provider', 'abacatepay').eq('user_id', input.userId).maybeSingle(),
    admin.from('pro_entitlements').select('status,current_period_end,grace_period_ends_at,revoked_at,metadata')
      .eq('user_id', input.userId).maybeSingle(),
  ])
  const linkedId = existingLink?.provider_subscription_id
  if (linkedId && linkedId !== input.subscription.id && existingEntitlement && entitlementIsActive(existingEntitlement)) {
    try {
      await cancelAbacateSubscription(input.subscription.id)
    } catch (error) {
      console.error('AbacatePay duplicate subscription cancel failed', error)
    }
    await recordSecurityEvent({
      eventType: 'billing_duplicate_subscription',
      severity: 'high',
      actorUserId: input.userId,
      route: '/api/webhooks/abacatepay',
      metadata: { provider: 'abacatepay', kept: linkedId, cancelled: input.subscription.id, checkoutId: input.checkoutId },
    })
    if (input.checkoutId) {
      await admin.from('billing_checkout_sessions').update({ status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('provider', 'abacatepay').eq('provider_checkout_id', input.checkoutId)
    }
    return { applied: false, reason: 'duplicate_subscription' }
  }

  const currentPeriodEnd = getNextBillingPeriod(input.paidAt, PRO_PLAN.cycle)
  if (!currentPeriodEnd) throw new Error('Período de cobrança inválido')

  const { data, error } = await (admin as unknown as BillingEventRpc).rpc('apply_abacatepay_subscription_event', {
    p_event_id: input.eventId,
    p_event_type: input.eventType,
    p_payload_hash: input.payloadHash,
    p_user_id: input.userId,
    p_provider_customer_id: input.subscription.customerId,
    p_provider_checkout_id: input.checkoutId,
    p_provider_subscription_id: input.subscription.id,
    p_entitlement_status: 'active',
    p_current_period_end: currentPeriodEnd,
    p_grace_period_ends_at: null,
    p_source_reference_hash: sha256(`abacatepay:${input.subscription.id}`),
    p_metadata: { devMode: input.subscription.devMode, plan: PRO_PLAN.productExternalId, cancelAtPeriodEnd: false, moneyReturned: false },
  })
  if (error) throw new Error(error.message || 'Billing event transaction failed')
  return data
}

function listFromPayload(payload: unknown): JsonRecord[] {
  if (Array.isArray(payload)) return payload.filter(isRecord)
  if (isRecord(payload)) {
    for (const key of ['data', 'items', 'subscriptions']) {
      const value = payload[key]
      if (Array.isArray(value)) return value.filter(isRecord)
    }
  }
  return []
}

/**
 * When the buyer comes back from the checkout, ask Abacate Pay about the checkouts this user
 * opened. A paid one unlocks Pro straight away, without waiting for the webhook. Previews have
 * no public webhook address, so there this is how a test purchase lands.
 */
export async function reconcileProCheckouts(userId: string): Promise<{ granted: boolean; pending: boolean }> {
  const mode = abacateKeyMode()
  const admin = createAdminClient()
  if (!mode || !admin) return { granted: false, pending: false }

  const since = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
  const { data: sessions } = await admin.from('billing_checkout_sessions')
    .select('provider_checkout_id,metadata,created_at')
    .eq('provider', 'abacatepay')
    .eq('user_id', userId)
    .eq('status', 'pending')
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(3)

  let pending = false
  for (const session of sessions || []) {
    const metadata = isRecord(session.metadata) ? session.metadata : {}
    if (metadata.devMode !== (mode === 'test')) continue
    pending = true
    let candidates: JsonRecord[] = []
    try {
      candidates = listFromPayload(await abacateRequest('/subscriptions/list', {
        query: { checkoutId: session.provider_checkout_id },
      }))
    } catch (error) {
      if (!isAbacateNotFound(error)) console.error('AbacatePay reconcile failed', error)
      continue
    }
    for (const candidate of candidates) {
      const verified = verifySubscription(candidate, mode, session.provider_checkout_id)
      if (!verified) continue
      await grantPro({
        eventId: `reconcile:${verified.id}`,
        eventType: 'kivora.checkout_reconciled',
        payloadHash: sha256(JSON.stringify({ id: verified.id, checkoutId: verified.checkoutId, createdAt: verified.createdAt })),
        userId,
        subscription: verified,
        checkoutId: session.provider_checkout_id,
        paidAt: verified.createdAt || new Date().toISOString(),
      })
      return { granted: true, pending: false }
    }
  }
  return { granted: false, pending }
}

// ---------------------------------------------------------------------------
// Webhook
// ---------------------------------------------------------------------------

export async function applyAbacateWebhook(rawBody: string) {
  const parsed: unknown = JSON.parse(rawBody)
  if (!isRecord(parsed)) throw new Error('Invalid webhook payload')

  const eventId = stringField(parsed, 'id')
  const eventType = stringField(parsed, 'event')
  const apiVersion = parsed.apiVersion
  const data = recordField(parsed, 'data')
  if (!eventId || !eventType || apiVersion !== 2 || !data) throw new Error('Invalid webhook envelope')

  const mode = abacateKeyMode()
  if (!mode) throw new AbacateApiError('ABACATEPAY_API_KEY ausente ou inválida', 503)
  // A test event never touches a live deployment, and a live event never touches a test one.
  if ((parsed.devMode === true) !== (mode === 'test')) return { applied: false, reason: 'environment_mismatch' }

  const subscription = recordField(data, 'subscription')
  const customer = recordField(data, 'customer')
  const checkout = recordField(data, 'checkout')
  const payment = recordField(data, 'payment')
  const subscriptionId = stringField(subscription, 'id')
  const checkoutId = stringField(checkout, 'id')
  const customerId = stringField(customer, 'id') || stringField(checkout, 'customerId')
  const frequency = stringField(subscription, 'frequency')
  const eventTime = stringField(payment, 'updatedAt') || stringField(payment, 'createdAt') ||
    stringField(subscription, 'updatedAt') || new Date().toISOString()
  const payloadHash = sha256(rawBody)

  // The plan has no free trial, so a trial never unlocks Pro.
  if (eventType === 'subscription.trial_started') return { applied: false, reason: 'trial_not_offered' }

  const cancelPolicyNextCycle = stringField(subscription, 'cancelPolicy') === 'NEXT_CYCLE'
  let entitlementStatus: string | null = null
  let currentPeriodEnd: string | null = null
  let gracePeriodEnd: string | null = null

  if (eventType === 'subscription.renewed') {
    entitlementStatus = 'active'
    currentPeriodEnd = getNextBillingPeriod(eventTime, frequency)
  } else if (eventType === 'subscription.payment_failed') {
    entitlementStatus = 'past_due'
    gracePeriodEnd = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString()
  } else if (eventType === 'subscription.cancelled') {
    entitlementStatus = 'revoked'
  } else if (['checkout.refunded', 'checkout.disputed', 'checkout.lost'].includes(eventType)) {
    entitlementStatus = 'revoked'
  }

  if (eventType !== 'subscription.completed' && !entitlementStatus) {
    return { applied: false, reason: 'event_not_actionable' }
  }
  if (!subscriptionId && !checkoutId) return { applied: false, reason: 'subscription_not_linked' }

  const admin = createAdminClient()
  if (!admin) throw new Error('SUPABASE_SERVICE_ROLE_KEY ausente')

  // First payment: the checkout must be one this server opened for a known user, and Abacate Pay
  // must confirm, by API, that the subscription it produced is active at the plan's price.
  if (eventType === 'subscription.completed') {
    if (!subscriptionId || !checkoutId) return { applied: false, reason: 'subscription_not_linked' }
    const { data: session, error } = await admin.from('billing_checkout_sessions')
      .select('user_id')
      .eq('provider', 'abacatepay')
      .eq('provider_checkout_id', checkoutId)
      .maybeSingle()
    if (error) throw new Error('Billing checkout lookup failed')
    if (!session) return { applied: false, reason: 'checkout_not_ours' }
    const verified = await fetchActiveSubscription(subscriptionId, checkoutId)
    if (!verified) return { applied: false, reason: 'payment_not_confirmed' }
    return grantPro({ eventId, eventType, payloadHash, userId: session.user_id, subscription: verified, checkoutId, paidAt: eventTime })
  }

  // Later events only act on a subscription this server already linked to a user.
  const links = admin.from('billing_provider_links').select('user_id').eq('provider', 'abacatepay')
  const { data: link, error: linkError } = subscriptionId
    ? await links.eq('provider_subscription_id', subscriptionId).maybeSingle()
    : await links.eq('provider_checkout_id', checkoutId!).maybeSingle()
  if (linkError) throw new Error('Billing link lookup failed')
  if (!link) return { applied: false, reason: 'subscription_not_linked' }

  const { data: entitlement, error: entitlementError } = await admin.from('pro_entitlements')
    .select('status,revoked_at,current_period_end,grace_period_ends_at,metadata')
    .eq('user_id', link.user_id)
    .eq('source', 'abacatepay')
    .maybeSingle()
  if (entitlementError) throw new Error('Billing entitlement lookup failed')
  if (!entitlement) return { applied: false, reason: 'subscription_not_active' }
  const lapsed = Boolean(entitlement.revoked_at) || !['active', 'trialing', 'past_due'].includes(entitlement.status)
  if (lapsed) {
    // A renewal that Abacate Pay charged after the grace period ran out still paid for a month:
    // give that month back, unless this subscription's money was refunded or disputed before.
    if (eventType !== 'subscription.renewed' || !subscriptionId) {
      return { applied: false, reason: 'subscription_not_active' }
    }
    const { data: moneyBack, error: moneyBackError } = await admin.from('billing_events')
      .select('event_id')
      .eq('provider', 'abacatepay')
      .eq('provider_subscription_id', subscriptionId)
      .in('event_type', ['checkout.refunded', 'checkout.disputed', 'checkout.lost'])
      .limit(1)
    if (moneyBackError) throw new Error('Billing history lookup failed')
    const lapsedMetadata = isRecord(entitlement.metadata) ? entitlement.metadata : {}
    if ((moneyBack && moneyBack.length > 0) || lapsedMetadata.moneyReturned === true) {
      return { applied: false, reason: 'subscription_refunded' }
    }
  }

  // A cancellation the customer asked for keeps the month already paid. One for a failed
  // payment, a refund or a dispute ends access now.
  const previousMetadata = isRecord(entitlement.metadata) ? entitlement.metadata : {}
  const paidMonthLeft = Boolean(
    entitlement.current_period_end && new Date(entitlement.current_period_end).getTime() > Date.now(),
  )
  const cancelAtPeriodEnd = eventType === 'subscription.cancelled' &&
    entitlement.status !== 'past_due' &&
    (cancelPolicyNextCycle || previousMetadata.cancelAtPeriodEnd === true || paidMonthLeft)
  if (cancelAtPeriodEnd) entitlementStatus = null

  // Repeated payment retries must not push the grace period forward each time.
  if (eventType === 'subscription.payment_failed' && entitlement.status === 'past_due' && entitlement.grace_period_ends_at) {
    gracePeriodEnd = entitlement.grace_period_ends_at
  }

  const sourceReference = subscriptionId || checkoutId
  const sourceReferenceHash = sourceReference ? sha256(`abacatepay:${sourceReference}`) : null

  if (entitlementStatus === 'active') {
    if (!subscriptionId || !currentPeriodEnd || !sourceReferenceHash) {
      throw new Error('Paid event is missing a subscription identity or billing period')
    }
    // A renewal also has to be confirmed by Abacate Pay before the paid period moves forward.
    const verified = await fetchActiveSubscription(subscriptionId)
    if (!verified) return { applied: false, reason: 'payment_not_confirmed' }
  }

  const metadata: JsonRecord = {
    apiVersion,
    frequency,
    devMode: mode === 'test',
    retryNumber: typeof data.retryNumber === 'number' ? data.retryNumber : null,
    cancelledDueTo: stringField(subscription, 'cancelledDueTo'),
    ...(cancelAtPeriodEnd ? { cancelAtPeriodEnd: true } : {}),
    ...(['checkout.refunded', 'checkout.disputed', 'checkout.lost'].includes(eventType) ? { moneyReturned: true } : {}),
  }

  const { data: result, error } = await (admin as unknown as BillingEventRpc).rpc(
    'apply_abacatepay_subscription_event',
    {
      p_event_id: eventId,
      p_event_type: eventType,
      p_payload_hash: payloadHash,
      p_user_id: link.user_id,
      p_provider_customer_id: customerId,
      p_provider_checkout_id: subscriptionId ? null : checkoutId,
      p_provider_subscription_id: subscriptionId,
      p_entitlement_status: entitlementStatus,
      p_current_period_end: currentPeriodEnd,
      p_grace_period_ends_at: gracePeriodEnd,
      p_source_reference_hash: sourceReferenceHash,
      p_metadata: metadata,
    },
  )
  if (error) throw new Error(error.message || 'Billing event transaction failed')

  // Money given back (refund, chargeback): access ends, and the subscription must not charge again.
  const moneyReturned = ['checkout.refunded', 'checkout.disputed', 'checkout.lost'].includes(eventType)
  if (moneyReturned && subscriptionId && isRecord(result) && result.duplicate !== true) {
    try {
      await cancelAbacateSubscription(subscriptionId)
    } catch (error) {
      if (!isAbacateNotFound(error)) console.error('AbacatePay cancel after refund failed', error)
    }
  }

  // Cancelled by the customer for the next cycle: keep the month they paid for, then stop.
  if (cancelAtPeriodEnd && isRecord(result) && result.duplicate !== true) {
    await admin.from('pro_entitlements').update({
      grace_period_ends_at: entitlement.current_period_end,
      metadata: { ...previousMetadata, cancelAtPeriodEnd: true },
      updated_at: new Date().toISOString(),
    }).eq('user_id', link.user_id)
    return { applied: true, cancelAtPeriodEnd: true }
  }
  return result
}
