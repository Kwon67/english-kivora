import 'server-only'

type EntitlementRow = {
  status: string
  current_period_end: string | null
  grace_period_ends_at: string | null
  revoked_at: string | null
  metadata?: unknown
}

/**
 * Production only honours purchases made with the live Stripe key. A purchase made in
 * Stripe's test mode (on a preview) is written to the same database, so without this a
 * test card could unlock the real site.
 */
export function billingAcceptsTestPurchases() {
  return process.env.VERCEL_ENV === 'preview' || (process.env.VERCEL_ENV !== 'production' && process.env.NODE_ENV !== 'production')
}

export function entitlementIsTestPurchase(metadata: unknown) {
  return Boolean(metadata && typeof metadata === 'object' && (metadata as Record<string, unknown>).devMode === true)
}

export function entitlementIsActive(entitlement: EntitlementRow) {
  if (entitlement.revoked_at) return false
  if (entitlementIsTestPurchase(entitlement.metadata) && !billingAcceptsTestPurchases()) return false
  if (entitlement.status === 'past_due') {
    return Boolean(
      entitlement.grace_period_ends_at &&
      new Date(entitlement.grace_period_ends_at).getTime() > Date.now(),
    )
  }
  if (!['active', 'trialing'].includes(entitlement.status)) return false
  if (!entitlement.current_period_end) return false
  const periodEnd = new Date(entitlement.current_period_end).getTime()
  if (periodEnd > Date.now()) return true
  if ((entitlement.metadata as { cancelAtPeriodEnd?: boolean } | null)?.cancelAtPeriodEnd) return false

  // Keep access during the three-day payment grace period even if the billing
  // webhook has not yet changed the status to past_due.
  const graceEnd = entitlement.grace_period_ends_at
    ? new Date(entitlement.grace_period_ends_at).getTime()
    : periodEnd + 3 * 24 * 60 * 60 * 1000
  return graceEnd > Date.now()
}
