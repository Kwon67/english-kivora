'use client'

import { useActionState } from 'react'
import { ArrowRight, Loader2 } from 'lucide-react'
import { startProCheckoutAction, type StartCheckoutState } from '@/app/billing-actions'

/**
 * Asks the server to open the Abacate Pay checkout. Nothing here decides the price or the
 * plan: the button only posts, and the server redirects to the payment page.
 */
export default function SubscribeProButton({ disabled = false, label = 'Assinar o Pro' }: { disabled?: boolean; label?: string }) {
  const [state, action, pending] = useActionState<StartCheckoutState, FormData>(
    () => startProCheckoutAction(),
    { error: null },
  )
  return (
    <form action={action} className="gm-pro-subscribe">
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
