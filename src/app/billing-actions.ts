'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import {
  billingIsConfigured,
  cancelStripeSubscription,
  cancelStripeSubscriptionAtPeriodEnd,
  createBillingPortalSession,
  createProCheckout,
} from '@/features/billing/providers/stripe'
import { getProAccess } from '@/features/billing/lib/proGate'
import { consumeRateLimit, recordSecurityEvent } from '@/features/security/lib/security'
import { createAdminClient, createClient } from '@/lib/supabase/server'

export async function cancelProSubscriptionAction(): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Não autenticado.' }

  const admin = createAdminClient()
  if (!admin) return { ok: false, error: 'Serviço de assinatura indisponível.' }
  const { data: link } = await admin
    .from('billing_provider_links')
    .select('provider_subscription_id')
    .eq('provider', 'stripe')
    .eq('user_id', user.id)
    .maybeSingle()
  if (!link?.provider_subscription_id) {
    return { ok: false, error: 'Assinatura ativa não encontrada.' }
  }

  const limit = await consumeRateLimit('billing_cancel_user', user.id, 3, 60 * 60)
  if (!limit.allowed) return { ok: false, error: 'Muitas tentativas. Aguarde antes de tentar novamente.' }

  try {
    const { data: entitlement } = await admin.from('pro_entitlements')
      .select('current_period_end,metadata')
      .eq('user_id', user.id)
      .maybeSingle()
    const now = new Date().toISOString()
    const periodEnd = entitlement?.current_period_end
    const paidMonthLeft = Boolean(periodEnd && new Date(periodEnd).getTime() > Date.now())
    // With a paid month left, Stripe stops the next charges and ends the subscription on its last day.
    if (paidMonthLeft) await cancelStripeSubscriptionAtPeriodEnd(link.provider_subscription_id)
    else await cancelStripeSubscription(link.provider_subscription_id)
    if (periodEnd && paidMonthLeft) {
      // The month already paid stays: access ends on the last paid day, and nothing renews.
      const metadata = entitlement.metadata && typeof entitlement.metadata === 'object' && !Array.isArray(entitlement.metadata)
        ? entitlement.metadata as Record<string, unknown>
        : {}
      const { error: keepError } = await admin.from('pro_entitlements').update({
        grace_period_ends_at: periodEnd,
        metadata: { ...metadata, cancelAtPeriodEnd: true },
        updated_at: now,
      }).eq('user_id', user.id)
      // Stripe already stopped the charges; its webhooks keep the paid month too.
      if (keepError) console.error('Pro cancellation saved at Stripe but not locally', keepError)
    } else {
      const { error: endError } = await admin.from('pro_entitlements').update({
        status: 'canceled',
        revoked_at: now,
        downgraded_at: now,
        grace_period_ends_at: null,
        updated_at: now,
      }).eq('user_id', user.id)
      if (endError) console.error('Pro cancellation saved at Stripe but not locally', endError)
    }
    await recordSecurityEvent({
      eventType: 'billing_subscription_cancelled',
      severity: 'medium',
      actorUserId: user.id,
      route: '/settings',
      metadata: { provider: 'stripe' },
    })
    revalidatePath('/settings')
    revalidatePath('/pro')
    return { ok: true }
  } catch (error) {
    console.error('Stripe cancellation failed', error)
    return { ok: false, error: 'Não foi possível cancelar agora, e sua assinatura segue como estava. Tente de novo em instantes.' }
  }
}

/** Where the buyer comes back after paying: this deployment, never an address the browser sends. */
function billingSiteUrl() {
  const branchHost = process.env.VERCEL_BRANCH_URL?.trim()
  if (process.env.VERCEL_ENV === 'preview' && branchHost) return `https://${branchHost}`
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (configured) return configured.replace(/\/+$/, '')
  return process.env.NODE_ENV === 'production' ? 'https://kivoraenglish.com.br' : 'http://localhost:3000'
}

export type StartCheckoutState = { error: string | null }

/**
 * Opens the Stripe checkout for the monthly Pro plan. The browser only asks; the price,
 * the product and the user the payment belongs to are all decided here on the server.
 */
export async function startProCheckoutAction(): Promise<StartCheckoutState> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login?next=/pro')

  if ((await getProAccess(user.id)).pro) redirect('/pro')
  if (!billingIsConfigured()) {
    return { error: 'A assinatura ainda não está disponível. Tente de novo mais tarde.' }
  }

  const limit = await consumeRateLimit('billing_checkout_user', user.id, 6, 60 * 60)
  if (!limit.allowed) return { error: 'Muitas tentativas seguidas. Nada foi cobrado. Aguarde um pouco e tente de novo.' }

  let checkoutUrl: string
  try {
    const checkout = await createProCheckout({ userId: user.id, email: user.email ?? null, siteUrl: billingSiteUrl() })
    checkoutUrl = checkout.url
  } catch (error) {
    console.error('Stripe checkout failed', error)
    return { error: 'Não foi possível abrir o pagamento agora. Nada foi cobrado. Tente de novo em instantes.' }
  }
  redirect(checkoutUrl)
}

export type OpenPortalState = { error: string | null }

/** Opens Stripe's page to change the card, see invoices, or cancel or resume the subscription. */
export async function openBillingPortalAction(): Promise<OpenPortalState> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login?next=/settings')
  if (!billingIsConfigured()) return { error: 'O gerenciamento da assinatura não está disponível agora.' }

  const limit = await consumeRateLimit('billing_portal_user', user.id, 10, 60 * 60)
  if (!limit.allowed) return { error: 'Muitas tentativas seguidas. Aguarde um pouco e tente de novo.' }

  let portalUrl: string | null
  try {
    portalUrl = await createBillingPortalSession({ userId: user.id, returnUrl: `${billingSiteUrl()}/settings#subscription` })
  } catch (error) {
    console.error('Stripe billing portal failed', error)
    return { error: 'Não foi possível abrir a página da assinatura agora. Tente de novo em instantes.' }
  }
  if (!portalUrl) return { error: 'Não encontramos uma assinatura paga nesta conta.' }
  redirect(portalUrl)
}
