import 'server-only'

import { entitlementIsActive } from './proAccess'
import { createAdminClient } from '@/lib/supabase/server'

export type BillingSummary = {
  access: 'admin' | 'pro' | 'free'
  status: string | null
  currentPeriodEnd: string | null
  gracePeriodEndsAt: string | null
  canCancel: boolean
  cancelAtPeriodEnd: boolean
  /** A Stripe customer exists: the portal can change the card, show invoices, cancel or resume. */
  canManage: boolean
}

export async function getBillingSummary(userId: string, role: string | null): Promise<BillingSummary> {
  if (role === 'admin') {
    return { access: 'admin', status: 'active', currentPeriodEnd: null, gracePeriodEndsAt: null, canCancel: false, cancelAtPeriodEnd: false, canManage: false }
  }

  const admin = createAdminClient()
  if (!admin) return { access: 'free', status: null, currentPeriodEnd: null, gracePeriodEndsAt: null, canCancel: false, cancelAtPeriodEnd: false, canManage: false }

  const [{ data: entitlement }, { data: link }] = await Promise.all([
    admin.from('pro_entitlements')
      .select('status,current_period_end,grace_period_ends_at,revoked_at,metadata')
      .eq('user_id', userId)
      .maybeSingle(),
    admin.from('billing_provider_links')
      .select('provider_subscription_id,provider_customer_id')
      .eq('provider', 'stripe')
      .eq('user_id', userId)
      .maybeSingle(),
  ])

  const pro = entitlement !== null && entitlementIsActive(entitlement)
  const metadata = entitlement?.metadata
  const cancelAtPeriodEnd = Boolean(
    metadata && typeof metadata === 'object' && !Array.isArray(metadata) &&
    (metadata as Record<string, unknown>).cancelAtPeriodEnd === true,
  )
  return {
    access: pro ? 'pro' : 'free',
    status: entitlement?.status || null,
    currentPeriodEnd: entitlement?.current_period_end || null,
    gracePeriodEndsAt: entitlement?.grace_period_ends_at || null,
    canCancel: pro && !cancelAtPeriodEnd && Boolean(link?.provider_subscription_id),
    cancelAtPeriodEnd: pro && cancelAtPeriodEnd,
    canManage: Boolean(link?.provider_customer_id),
  }
}
