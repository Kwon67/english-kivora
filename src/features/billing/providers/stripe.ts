import 'server-only'

import { createHash, randomUUID } from 'crypto'
import Stripe from 'stripe'
import { createAdminClient } from '@/lib/supabase/server'
import { getNextBillingPeriod } from '@/features/billing/lib/billingCycle'
import { PRO_PLAN } from '@/features/billing/lib/proPlan'
import { entitlementIsActive } from '@/features/billing/lib/proAccess'
import { recordSecurityEvent } from '@/features/security/lib/security'

type JsonRecord = Record<string, unknown>
type Mode = 'test' | 'live'

type BillingEventRpc = {
  rpc(name: 'apply_stripe_subscription_event', args: {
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

export class BillingNotConfiguredError extends Error {
  readonly status = 503
}

/** Events that mean the money went back to the customer. Pro ends and never comes back for that subscription. */
const MONEY_RETURNED_EVENTS = ['charge.refunded', 'charge.dispute.created']
const GRACE_DAYS = 3

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function sha256(value: string) {
  return createHash('sha256').update(value).digest('hex')
}

function idOf(value: string | { id: string } | null | undefined) {
  if (!value) return null
  return typeof value === 'string' ? value : value.id
}

function isoFromUnix(seconds: number | null | undefined) {
  return typeof seconds === 'number' && Number.isFinite(seconds) ? new Date(seconds * 1000).toISOString() : null
}

/** Test keys start with sk_test_ (or rk_test_), live keys with sk_live_ (or rk_live_). Anything else is missing. */
export function stripeKeyMode(): Mode | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim()
  if (!key) return null
  if (/^(sk|rk)_test_/.test(key)) return 'test'
  if (/^(sk|rk)_live_/.test(key)) return 'live'
  return null
}

function webhookSecret() {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim()
  return secret && secret.startsWith('whsec_') ? secret : null
}

/**
 * The Subscribe button opens only when both keys are set. Without the webhook secret a renewal
 * would never reach the site, and a customer who paid for the second month would lose Pro.
 */
export function billingIsConfigured() {
  return stripeKeyMode() !== null && webhookSecret() !== null
}

let client: Stripe | null = null
let clientKey: string | null = null

function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim()
  if (!key || !stripeKeyMode()) throw new BillingNotConfiguredError('STRIPE_SECRET_KEY ausente ou inválida')
  if (!client || clientKey !== key) {
    client = new Stripe(key, { maxNetworkRetries: 2, timeout: 12_000, appInfo: { name: 'Kivora English' } })
    clientKey = key
  }
  return client
}

function requireMode(): Mode {
  const mode = stripeKeyMode()
  if (!mode) throw new BillingNotConfiguredError('STRIPE_SECRET_KEY ausente ou inválida')
  return mode
}

function isStripeMissing(error: unknown) {
  return error instanceof Stripe.errors.StripeInvalidRequestError && error.code === 'resource_missing'
}

/**
 * Checks the Stripe-Signature header against the exact body. Returns the event only when it was
 * signed with this site's webhook secret in the last five minutes; anything else is null.
 */
export function verifyStripeWebhook(rawBody: string, signature: string | null): Stripe.Event | null {
  const secret = webhookSecret()
  if (!secret || !signature) return null
  try {
    return Stripe.webhooks.constructEvent(rawBody, signature, secret)
  } catch {
    return null
  }
}

export async function cancelStripeSubscription(subscriptionId: string) {
  try {
    await stripe().subscriptions.cancel(subscriptionId)
  } catch (error) {
    if (!isStripeMissing(error)) throw error
  }
}

/** Stops the next charges and keeps the month already paid. */
export async function cancelStripeSubscriptionAtPeriodEnd(subscriptionId: string) {
  await stripe().subscriptions.update(subscriptionId, { cancel_at_period_end: true })
}

// ---------------------------------------------------------------------------
// Price and checkout
// ---------------------------------------------------------------------------

export function priceMatchesPlan(price: Stripe.Price | null | undefined, mode: Mode) {
  return Boolean(
    price &&
    price.active &&
    price.type === 'recurring' &&
    price.currency === 'brl' &&
    price.unit_amount === PRO_PLAN.priceCents &&
    price.recurring?.interval === 'month' &&
    price.recurring.interval_count === 1 &&
    price.livemode === (mode === 'live'),
  )
}

let pricePromise: { mode: Mode; promise: Promise<string> } | null = null

async function resolveProPrice(mode: Mode): Promise<string> {
  const configuredId = process.env.STRIPE_PRO_PRICE_ID?.trim()
  if (configuredId) {
    const price = await stripe().prices.retrieve(configuredId)
    if (!priceMatchesPlan(price, mode)) throw new Error('O preço Pro configurado não é a mensalidade de R$ 29,90.')
    return price.id
  }

  // No price set: find ours by its lookup key, or create it once. Bruce only has to give the keys.
  const found = await stripe().prices.list({ lookup_keys: [PRO_PLAN.priceLookupKey], active: true, limit: 1 })
  let price: Stripe.Price | undefined = found.data[0]
  if (!price) {
    price = await stripe().prices.create({
      currency: 'brl',
      unit_amount: PRO_PLAN.priceCents,
      recurring: { interval: 'month', interval_count: 1 },
      lookup_key: PRO_PLAN.priceLookupKey,
      product_data: { name: PRO_PLAN.name },
    }, { idempotencyKey: `kivora-price:${PRO_PLAN.priceLookupKey}:${mode}` })
  }
  if (!priceMatchesPlan(price, mode)) throw new Error('O preço Pro na Stripe não confere com a mensalidade de R$ 29,90.')
  return price.id
}

function ensureProPrice(mode: Mode) {
  if (!pricePromise || pricePromise.mode !== mode) {
    const promise = resolveProPrice(mode).catch(error => {
      pricePromise = null
      throw error
    })
    pricePromise = { mode, promise }
  }
  return pricePromise.promise
}

export function isStripeCheckoutUrl(value: string | null) {
  if (!value) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname === 'checkout.stripe.com'
  } catch {
    return false
  }
}

/**
 * Opens a Stripe Checkout for the monthly plan and remembers, on the server, which user it
 * belongs to. That record is the only way a later payment finds its user.
 */
export async function createProCheckout({ userId, email, siteUrl }: { userId: string; email: string | null; siteUrl: string }) {
  const mode = requireMode()
  const admin = createAdminClient()
  if (!admin) throw new Error('SUPABASE_SERVICE_ROLE_KEY ausente')

  const priceId = await ensureProPrice(mode)
  const { data: link } = await admin.from('billing_provider_links').select('provider_customer_id')
    .eq('provider', 'stripe').eq('user_id', userId).maybeSingle()
  const customerId = link?.provider_customer_id || null

  const reference = randomUUID()
  const session = await stripe().checkout.sessions.create({
    mode: 'subscription',
    line_items: [{ price: priceId, quantity: 1 }],
    client_reference_id: userId,
    ...(customerId ? { customer: customerId } : email ? { customer_email: email } : {}),
    metadata: { kivoraReference: reference },
    subscription_data: { metadata: { kivoraReference: reference } },
    success_url: `${siteUrl}/pro?checkout=retorno`,
    cancel_url: `${siteUrl}/pro`,
    locale: 'pt-BR',
  }, { idempotencyKey: `kivora-checkout:${reference}` })

  if (!session.id.startsWith('cs_') || !isStripeCheckoutUrl(session.url) || session.livemode !== (mode === 'live')) {
    throw new Error('O checkout criado não confere.')
  }
  if (session.amount_total !== null && session.amount_total < PRO_PLAN.priceCents) {
    throw new Error('O checkout criado tem valor abaixo do plano.')
  }

  const { error } = await admin.from('billing_checkout_sessions').insert({
    provider: 'stripe',
    provider_checkout_id: session.id,
    user_id: userId,
    status: 'pending',
    metadata: { reference, devMode: mode === 'test', amount: session.amount_total ?? PRO_PLAN.priceCents },
  })
  if (error) throw new Error('Não foi possível registrar o checkout.')
  return { url: session.url!, checkoutId: session.id }
}

// ---------------------------------------------------------------------------
// Customer portal (change card, see invoices, cancel or resume)
// ---------------------------------------------------------------------------

export function isStripePortalUrl(value: string | null) {
  if (!value) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname === 'billing.stripe.com'
  } catch {
    return false
  }
}

let portalConfigPromise: { mode: Mode; promise: Promise<string> } | null = null

/**
 * The portal shows only what the plan allows: change the card, see invoices, and cancel at the
 * end of the paid month. No plan switch, no quantity change. Created once by the site, so Bruce
 * has nothing to set up in the dashboard.
 */
async function resolvePortalConfiguration(mode: Mode): Promise<string> {
  const existing = await stripe().billingPortal.configurations.list({ active: true, limit: 100 })
  const ours = existing.data.find(config => config.metadata?.kivora === 'pro-portal-v1')
  if (ours) return ours.id
  const created = await stripe().billingPortal.configurations.create({
    business_profile: { headline: 'Kivora English: sua assinatura Pro' },
    features: {
      payment_method_update: { enabled: true },
      invoice_history: { enabled: true },
      customer_update: { enabled: false },
      subscription_cancel: { enabled: true, mode: 'at_period_end', proration_behavior: 'none' },
      subscription_update: { enabled: false },
    },
    metadata: { kivora: 'pro-portal-v1' },
  }, { idempotencyKey: `kivora-portal:pro-portal-v1:${mode}` })
  return created.id
}

function ensurePortalConfiguration(mode: Mode) {
  if (!portalConfigPromise || portalConfigPromise.mode !== mode) {
    const promise = resolvePortalConfiguration(mode).catch(error => {
      portalConfigPromise = null
      throw error
    })
    portalConfigPromise = { mode, promise }
  }
  return portalConfigPromise.promise
}

/** Opens Stripe's own page where this user manages the subscription. Only for a customer this server linked. */
export async function createBillingPortalSession({ userId, returnUrl }: { userId: string; returnUrl: string }) {
  const mode = requireMode()
  const admin = createAdminClient()
  if (!admin) throw new Error('SUPABASE_SERVICE_ROLE_KEY ausente')
  const { data: link } = await admin.from('billing_provider_links').select('provider_customer_id')
    .eq('provider', 'stripe').eq('user_id', userId).maybeSingle()
  const customerId = link?.provider_customer_id
  if (!customerId) return null

  const configuration = await ensurePortalConfiguration(mode)
  const session = await stripe().billingPortal.sessions.create({
    customer: customerId,
    configuration,
    return_url: returnUrl,
    locale: 'pt-BR',
  })
  if (!isStripePortalUrl(session.url) || session.livemode !== (mode === 'live')) {
    throw new Error('O portal criado não confere.')
  }
  return session.url
}

// ---------------------------------------------------------------------------
// Payment proof
// ---------------------------------------------------------------------------

export type VerifiedSubscription = {
  id: string
  customerId: string | null
  createdAt: string | null
  periodEnd: string | null
  devMode: boolean
}

/** Only an active subscription, in this key's mode, for exactly one Pro at R$ 29,90 a month, counts. */
export function verifySubscription(subscription: Stripe.Subscription | null | undefined, mode: Mode): VerifiedSubscription | null {
  if (!subscription || !subscription.id?.startsWith('sub_')) return null
  if (subscription.status !== 'active') return null
  if (subscription.livemode !== (mode === 'live')) return null
  const items = subscription.items?.data || []
  if (items.length !== 1) return null
  const [item] = items
  if ((item.quantity ?? 1) !== 1 || !priceMatchesPlan(item.price, mode)) return null
  return {
    id: subscription.id,
    customerId: idOf(subscription.customer),
    createdAt: isoFromUnix(subscription.created),
    periodEnd: isoFromUnix(item.current_period_end),
    devMode: mode === 'test',
  }
}

/** Asks Stripe itself whether this subscription is paid. A webhook body alone is never trusted. */
async function fetchActiveSubscription(subscriptionId: string) {
  const mode = requireMode()
  try {
    return verifySubscription(await stripe().subscriptions.retrieve(subscriptionId), mode)
  } catch (error) {
    if (isStripeMissing(error)) return null
    throw error
  }
}

async function grantPro(input: {
  eventId: string
  eventType: string
  payloadHash: string
  userId: string
  subscription: VerifiedSubscription
  checkoutId: string | null
}) {
  const admin = createAdminClient()
  if (!admin) throw new Error('SUPABASE_SERVICE_ROLE_KEY ausente')

  // A second subscription for someone who is already Pro (two tabs, two payments) would charge
  // twice a month and replace the link to the first one, which then could never be cancelled
  // from the site. Keep the first, stop the second at Stripe, and flag it for a refund.
  const [{ data: existingLink }, { data: existingEntitlement }] = await Promise.all([
    admin.from('billing_provider_links').select('provider_subscription_id')
      .eq('provider', 'stripe').eq('user_id', input.userId).maybeSingle(),
    admin.from('pro_entitlements').select('status,current_period_end,grace_period_ends_at,revoked_at,metadata')
      .eq('user_id', input.userId).maybeSingle(),
  ])
  const linkedId = existingLink?.provider_subscription_id
  if (linkedId && linkedId !== input.subscription.id && existingEntitlement && entitlementIsActive(existingEntitlement)) {
    try {
      await cancelStripeSubscription(input.subscription.id)
    } catch (error) {
      console.error('Stripe duplicate subscription cancel failed', error)
    }
    await recordSecurityEvent({
      eventType: 'billing_duplicate_subscription',
      severity: 'high',
      actorUserId: input.userId,
      route: '/api/webhooks/stripe',
      metadata: { provider: 'stripe', kept: linkedId, cancelled: input.subscription.id, checkoutId: input.checkoutId },
    })
    if (input.checkoutId) {
      await admin.from('billing_checkout_sessions').update({ status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('provider', 'stripe').eq('provider_checkout_id', input.checkoutId)
    }
    return { applied: false, reason: 'duplicate_subscription' }
  }

  const currentPeriodEnd = input.subscription.periodEnd ||
    getNextBillingPeriod(input.subscription.createdAt || new Date().toISOString(), PRO_PLAN.cycle)
  if (!currentPeriodEnd) throw new Error('Período de cobrança inválido')

  const { data, error } = await (admin as unknown as BillingEventRpc).rpc('apply_stripe_subscription_event', {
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
    p_source_reference_hash: sha256(`stripe:${input.subscription.id}`),
    p_metadata: { devMode: input.subscription.devMode, plan: PRO_PLAN.priceLookupKey, cancelAtPeriodEnd: false, moneyReturned: false },
  })
  if (error) throw new Error(error.message || 'Billing event transaction failed')
  return data
}

/**
 * When the buyer comes back from the checkout, ask Stripe about the checkouts this user opened.
 * A paid one unlocks Pro straight away, without waiting for the webhook.
 */
export async function reconcileProCheckouts(userId: string): Promise<{ granted: boolean; pending: boolean }> {
  const mode = stripeKeyMode()
  const admin = createAdminClient()
  if (!mode || !admin) return { granted: false, pending: false }

  const since = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
  const { data: sessions } = await admin.from('billing_checkout_sessions')
    .select('provider_checkout_id,metadata,created_at')
    .eq('provider', 'stripe')
    .eq('user_id', userId)
    .eq('status', 'pending')
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(3)

  let pending = false
  for (const row of sessions || []) {
    const metadata = isRecord(row.metadata) ? row.metadata : {}
    if (metadata.devMode !== (mode === 'test')) continue
    let session: Stripe.Checkout.Session
    try {
      session = await stripe().checkout.sessions.retrieve(row.provider_checkout_id)
    } catch (error) {
      if (!isStripeMissing(error)) console.error('Stripe reconcile failed', error)
      continue
    }
    if (session.status === 'expired') {
      await admin.from('billing_checkout_sessions').update({ status: 'expired', updated_at: new Date().toISOString() })
        .eq('provider', 'stripe').eq('provider_checkout_id', row.provider_checkout_id)
      continue
    }
    pending = true
    const subscriptionId = idOf(session.subscription)
    if (session.status !== 'complete' || !subscriptionId) continue
    const verified = await fetchActiveSubscription(subscriptionId)
    if (!verified || verified.customerId !== idOf(session.customer)) continue
    await grantPro({
      eventId: `reconcile:${verified.id}`,
      eventType: 'kivora.checkout_reconciled',
      payloadHash: sha256(JSON.stringify({ id: verified.id, checkoutId: session.id, createdAt: verified.createdAt })),
      userId,
      subscription: verified,
      checkoutId: session.id,
    })
    return { granted: true, pending: false }
  }
  return { granted: false, pending }
}

// ---------------------------------------------------------------------------
// Webhook
// ---------------------------------------------------------------------------

type Outcome = { applied: boolean; reason?: string; [key: string]: unknown }

/** The subscription an invoice belongs to, in the 2025+ API shape. */
function invoiceSubscriptionId(invoice: Stripe.Invoice) {
  return idOf(invoice.parent?.subscription_details?.subscription ?? null)
}

async function firstPayment(event: Stripe.Event, session: Stripe.Checkout.Session, payloadHash: string): Promise<Outcome> {
  if (session.mode !== 'subscription') return { applied: false, reason: 'event_not_actionable' }
  const subscriptionId = idOf(session.subscription)
  if (!subscriptionId) return { applied: false, reason: 'subscription_not_linked' }

  const admin = createAdminClient()
  if (!admin) throw new Error('SUPABASE_SERVICE_ROLE_KEY ausente')
  // The checkout must be one this server opened for a known user.
  const { data: row, error } = await admin.from('billing_checkout_sessions')
    .select('user_id')
    .eq('provider', 'stripe')
    .eq('provider_checkout_id', session.id)
    .maybeSingle()
  if (error) throw new Error('Billing checkout lookup failed')
  if (!row) return { applied: false, reason: 'checkout_not_ours' }

  // And Stripe must confirm, by API, that the subscription it produced is active at the plan's price.
  const verified = await fetchActiveSubscription(subscriptionId)
  if (!verified || verified.customerId !== idOf(session.customer)) return { applied: false, reason: 'payment_not_confirmed' }
  const result = await grantPro({
    eventId: event.id,
    eventType: event.type,
    payloadHash,
    userId: row.user_id,
    subscription: verified,
    checkoutId: session.id,
  })
  return isRecord(result) ? result as Outcome : { applied: true }
}

export async function applyStripeWebhook(event: Stripe.Event, rawBody: string): Promise<Outcome> {
  const mode = requireMode()
  // A test event never touches a live deployment, and a live event never touches a test one.
  if (event.livemode !== (mode === 'live')) return { applied: false, reason: 'environment_mismatch' }
  const payloadHash = sha256(rawBody)

  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    return firstPayment(event, event.data.object, payloadHash)
  }

  let subscriptionId: string | null = null
  let customerId: string | null = null
  let entitlementStatus: string | null = null
  let gracePeriodEnd: string | null = null
  let cancelRequested: boolean | null = null

  if (event.type === 'invoice.paid') {
    const invoice = event.data.object
    // The first invoice is the checkout's own payment, handled above.
    if (invoice.billing_reason === 'subscription_create') return { applied: false, reason: 'first_payment_via_checkout' }
    subscriptionId = invoiceSubscriptionId(invoice)
    customerId = idOf(invoice.customer)
    entitlementStatus = 'active'
  } else if (event.type === 'invoice.payment_failed') {
    const invoice = event.data.object
    subscriptionId = invoiceSubscriptionId(invoice)
    customerId = idOf(invoice.customer)
    entitlementStatus = 'past_due'
    gracePeriodEnd = new Date(Date.now() + GRACE_DAYS * 24 * 60 * 60 * 1000).toISOString()
  } else if (event.type === 'customer.subscription.deleted') {
    subscriptionId = event.data.object.id
    customerId = idOf(event.data.object.customer)
    entitlementStatus = 'revoked'
  } else if (event.type === 'customer.subscription.updated') {
    // Only a change in "cancel at the end of the period" matters here (for example, a cancellation
    // made in the Stripe dashboard). Everything else about the subscription arrives as invoices.
    subscriptionId = event.data.object.id
    customerId = idOf(event.data.object.customer)
    cancelRequested = event.data.object.cancel_at_period_end || Boolean(event.data.object.cancel_at)
  } else if (event.type === 'charge.refunded') {
    const charge = event.data.object
    // A partial refund (a goodwill discount) keeps the subscription; only a full refund ends Pro.
    if (!charge.refunded) return { applied: false, reason: 'partial_refund' }
    customerId = idOf(charge.customer)
    entitlementStatus = 'revoked'
  } else if (event.type === 'charge.dispute.created') {
    const chargeId = idOf(event.data.object.charge)
    if (!chargeId) return { applied: false, reason: 'subscription_not_linked' }
    const charge = await stripe().charges.retrieve(chargeId)
    customerId = idOf(charge.customer)
    entitlementStatus = 'revoked'
  } else {
    return { applied: false, reason: 'event_not_actionable' }
  }

  if (!subscriptionId && !customerId) return { applied: false, reason: 'subscription_not_linked' }

  const admin = createAdminClient()
  if (!admin) throw new Error('SUPABASE_SERVICE_ROLE_KEY ausente')

  // Later events only act on a subscription this server already linked to a user.
  const links = admin.from('billing_provider_links').select('user_id,provider_subscription_id').eq('provider', 'stripe')
  const { data: link, error: linkError } = subscriptionId
    ? await links.eq('provider_subscription_id', subscriptionId).maybeSingle()
    : await links.eq('provider_customer_id', customerId!).maybeSingle()
  if (linkError) throw new Error('Billing link lookup failed')
  if (!link) return { applied: false, reason: 'subscription_not_linked' }
  subscriptionId ||= link.provider_subscription_id

  const { data: entitlement, error: entitlementError } = await admin.from('pro_entitlements')
    .select('status,revoked_at,current_period_end,grace_period_ends_at,metadata')
    .eq('user_id', link.user_id)
    .eq('source', 'stripe')
    .maybeSingle()
  if (entitlementError) throw new Error('Billing entitlement lookup failed')
  if (!entitlement) return { applied: false, reason: 'subscription_not_active' }
  const previousMetadata = isRecord(entitlement.metadata) ? entitlement.metadata : {}

  const lapsed = Boolean(entitlement.revoked_at) || !['active', 'trialing', 'past_due'].includes(entitlement.status)
  if (lapsed) {
    // A renewal that Stripe charged after the grace period ran out still paid for a month: give
    // that month back, unless this subscription's money was refunded or disputed before.
    if (event.type !== 'invoice.paid' || !subscriptionId) return { applied: false, reason: 'subscription_not_active' }
    const { data: moneyBack, error: moneyBackError } = await admin.from('billing_events')
      .select('event_id')
      .eq('provider', 'stripe')
      .eq('provider_subscription_id', subscriptionId)
      .in('event_type', MONEY_RETURNED_EVENTS)
      .limit(1)
    if (moneyBackError) throw new Error('Billing history lookup failed')
    if ((moneyBack && moneyBack.length > 0) || previousMetadata.moneyReturned === true) {
      return { applied: false, reason: 'subscription_refunded' }
    }
  }

  const moneyReturned = MONEY_RETURNED_EVENTS.includes(event.type)

  // A subscription that ends (cancelled by the customer, or by Stripe at the end of the period)
  // keeps the month already paid. One that ends for a failed payment or a refund ends now.
  const paidMonthLeft = Boolean(
    entitlement.current_period_end && new Date(entitlement.current_period_end).getTime() > Date.now(),
  )
  const keepPaidMonth = event.type === 'customer.subscription.deleted' &&
    entitlement.status !== 'past_due' && previousMetadata.moneyReturned !== true && paidMonthLeft
  if (keepPaidMonth) entitlementStatus = null

  // Repeated payment retries must not push the grace period forward each time.
  if (event.type === 'invoice.payment_failed' && entitlement.status === 'past_due' && entitlement.grace_period_ends_at) {
    gracePeriodEnd = entitlement.grace_period_ends_at
  }

  let currentPeriodEnd: string | null = null
  if (entitlementStatus === 'active') {
    if (!subscriptionId) throw new Error('Paid event is missing a subscription identity')
    // A renewal also has to be confirmed by Stripe before the paid period moves forward.
    const verified = await fetchActiveSubscription(subscriptionId)
    if (!verified) return { applied: false, reason: 'payment_not_confirmed' }
    currentPeriodEnd = verified.periodEnd || getNextBillingPeriod(new Date().toISOString(), PRO_PLAN.cycle)
    if (!currentPeriodEnd) throw new Error('Período de cobrança inválido')
  }

  const metadata: JsonRecord = {
    devMode: mode === 'test',
    ...(keepPaidMonth ? { cancelAtPeriodEnd: true } : {}),
    ...(cancelRequested !== null ? { cancelAtPeriodEnd: cancelRequested } : {}),
    ...(entitlementStatus === 'active' ? { cancelAtPeriodEnd: previousMetadata.cancelAtPeriodEnd === true } : {}),
    ...(moneyReturned ? { moneyReturned: true } : {}),
  }

  const { data: result, error } = await (admin as unknown as BillingEventRpc).rpc('apply_stripe_subscription_event', {
    p_event_id: event.id,
    p_event_type: event.type,
    p_payload_hash: payloadHash,
    p_user_id: link.user_id,
    p_provider_customer_id: customerId,
    p_provider_checkout_id: null,
    p_provider_subscription_id: subscriptionId,
    p_entitlement_status: entitlementStatus,
    p_current_period_end: currentPeriodEnd,
    p_grace_period_ends_at: gracePeriodEnd,
    p_source_reference_hash: subscriptionId ? sha256(`stripe:${subscriptionId}`) : null,
    p_metadata: metadata,
  })
  if (error) throw new Error(error.message || 'Billing event transaction failed')
  const fresh = !(isRecord(result) && result.duplicate === true)

  // Money given back (refund, chargeback): access ends, and the subscription must not charge again.
  if (moneyReturned && subscriptionId && fresh) {
    try {
      await cancelStripeSubscription(subscriptionId)
    } catch (cancelError) {
      console.error('Stripe cancel after refund failed', cancelError)
    }
  }

  // No status change, only the "cancel at period end" flag or the paid month kept.
  if ((keepPaidMonth || cancelRequested !== null) && fresh) {
    const cancelAtPeriodEnd = keepPaidMonth || cancelRequested === true
    await admin.from('pro_entitlements').update({
      grace_period_ends_at: cancelAtPeriodEnd ? entitlement.current_period_end : null,
      metadata: { ...previousMetadata, cancelAtPeriodEnd },
      updated_at: new Date().toISOString(),
    }).eq('user_id', link.user_id)
    return { applied: true, cancelAtPeriodEnd }
  }
  return isRecord(result) ? result as Outcome : { applied: true }
}
