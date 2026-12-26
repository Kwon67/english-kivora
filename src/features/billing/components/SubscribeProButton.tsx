'use client'

import Link from 'next/link'
import { PURCHASE_ACCEPTANCE } from '@/lib/legalVersions'
import { PRO_PLAN } from '../lib/proPlan'
import { useActionState } from 'react'
import { ArrowRight, Loader2 } from 'lucide-react'
import { startProCheckoutAction, type StartCheckoutState } from '@/app/billing-actions'

/**
 * Asks the server to open the Stripe checkout. Nothing here decides the price or the
 * plan: the button only posts, and the server redirects to the payment page.
 */
export default function SubscribeProButton({ disabled = false, label = 'Assinar o Pro' }: { disabled?: boolean; label?: string }) {
  const [state, action, pending] = useActionState<StartCheckoutState, FormData>(
    (_, form) => startProCheckoutAction(form),
    { error: null },
  )
  return (
    <form action={action} className="gm-pro-subscribe">
      {!disabled && (
        <label className="mb-5 flex items-start gap-3 text-sm leading-6">
          <input type="checkbox" name="accept" required value={PURCHASE_ACCEPTANCE} className="mt-1 size-4 shrink-0" />
          <span>Sou maior de idade, aceito os <Link className="underline" href="/terms" target="_blank">Termos de uso</Link>,
            li a <Link className="underline" href="/privacy" target="_blank">Política de privacidade</Link> e autorizo
            a cobrança mensal automática de {PRO_PLAN.priceLabel} até o cancelamento. Posso desistir em até 7 dias pelo atendimento.</span>
        </label>
      )}
      <button type="submit" className="g-pill" disabled={disabled || pending} aria-busy={pending || undefined}>
        {pending ? 'Abrindo o pagamento' : label}
        {pending
          ? <Loader2 size={17} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          : <ArrowRight size={17} aria-hidden="true" />}
      </button>
      {state.error ? <p className="gm-feedback" data-state="error" role="alert">{state.error}</p> : null}
    </form>
  )
}
