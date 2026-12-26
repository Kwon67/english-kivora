import 'server-only'

import { createHash } from 'node:crypto'
import { cache } from 'react'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import { PRO_PLAN } from './proPlan'
import { entitlementIsActive } from './proAccess'

export type ProAccess = {
  pro: boolean
  via: 'admin' | 'subscription' | null
}

/**
 * The only answer to "is this person Pro?". It reads the entitlement with the service role,
 * which the browser never holds, from a row that only the payment webhook and the payment
 * check write. Nothing the browser sends (cookies aside, to know who is asking) is consulted.
 * Any failure counts as not Pro.
 */
export const getProAccess = cache(async (userId: string): Promise<ProAccess> => {
  const admin = createAdminClient()
  if (!admin || !userId) return { pro: false, via: null }

  const [{ data: profile, error: profileError }, { data: entitlement, error: entitlementError }, link] = await Promise.all([
    admin.from('profiles').select('role').eq('id', userId).maybeSingle(),
    admin.from('pro_entitlements')
      .select('source,source_reference_hash,status,current_period_end,grace_period_ends_at,revoked_at,metadata')
      .eq('user_id', userId)
      .maybeSingle(),
    admin.from('billing_provider_links').select('provider_subscription_id')
      .eq('provider', 'stripe').eq('user_id', userId).maybeSingle(),
  ])

  if (!profileError && profile?.role === 'admin') return { pro: true, via: 'admin' }
  const subscription = link.data?.provider_subscription_id
  const meta = entitlement?.metadata as Record<string, unknown> | null
  if (profileError || !profile || entitlementError || !entitlement || link.error || !subscription?.startsWith('sub_')
    || entitlement.source !== 'stripe' || !entitlement.current_period_end || entitlement.status === 'trialing'
    || !Number.isFinite(Date.parse(entitlement.current_period_end)) || meta?.plan !== PRO_PLAN.priceLookupKey
    || typeof meta.devMode !== 'boolean' || meta.moneyReturned === true
    || entitlement.source_reference_hash !== createHash('sha256').update('stripe:' + subscription).digest('hex')) {
    return { pro: false, via: null }
  }
  return entitlementIsActive(entitlement) ? { pro: true, via: 'subscription' } : { pro: false, via: null }
})

export const PRO_REQUIRED_ERROR = 'Recurso exclusivo do Kivora Pro.'

export type ProGateResult =
  | { ok: true; userId: string }
  | { ok: false; reason: 'unauthenticated' | 'not_pro'; error: string }

/** For server actions and route handlers: who is asking, and may they use a Pro feature. */
export async function requireProUser(): Promise<ProGateResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, reason: 'unauthenticated', error: 'Não autenticado' }
  const access = await getProAccess(user.id)
  if (!access.pro) return { ok: false, reason: 'not_pro', error: PRO_REQUIRED_ERROR }
  return { ok: true, userId: user.id }
}
