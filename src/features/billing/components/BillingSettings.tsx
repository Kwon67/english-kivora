'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { cancelProSubscriptionAction } from '@/app/billing-actions'
import type { BillingSummary } from '@/features/billing/lib/billingSummary'
import { notify } from '@/lib/toast'

function formatDate(value: string | null) {
  if (!value) return null
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'America/Maceio' }).format(new Date(value))
}

export default function BillingSettings({ summary }: { summary: BillingSummary }) {
  const [cancelPending, setCancelPending] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [confirmingCancel, setConfirmingCancel] = useState(false)
  const isAdmin = summary.access === 'admin'
  const isPro = summary.access === 'pro'

  // window.confirm() saiu: nativo, não estilizado, trava a thread, e o Chrome passa a
  // devolver false direto depois de alguns confirms seguidos na mesma aba — silenciosamente
  // cancelando o cancelamento. Uma ação financeira irreversível merece o mesmo tratamento
  // visual/a11y do resto do app; ConfirmDialog já existe e já é usado em outros lugares.
  async function cancelSubscription() {
    setConfirmingCancel(false)
    setCancelPending(true)
    setCancelError('')
    const result = await cancelProSubscriptionAction()
    setCancelPending(false)
    if (!result.ok) {
      setCancelError(result.error || 'Não foi possível cancelar.')
      return
    }
    notify.success('Assinatura cancelada.')
    window.location.reload()
  }

  const planName = isAdmin ? 'Acesso administrativo integral' : isPro ? 'Plano Pro' : 'Plano Free'

  return (
    <section id="subscription" className="gm-settings-group" aria-labelledby="subscription-title">
      <h2 id="subscription-title" className="gm-h2">Assinatura</h2>
      <div className="gm-plan">
        <p className="gm-prompt-label">Seu plano</p>
        <p className="gm-plan-name">{planName}</p>
        <p className="gm-setting-desc">
          {isAdmin
            ? 'Sua conta administrativa possui todos os recursos liberados.'
            : isPro && summary.status === 'past_due'
              ? `Pagamento pendente${formatDate(summary.gracePeriodEndsAt) ? ` até ${formatDate(summary.gracePeriodEndsAt)}` : ''}.`
              : isPro
                ? `Assinatura ativa${formatDate(summary.currentPeriodEnd) ? ` até ${formatDate(summary.currentPeriodEnd)}` : ''}.`
                : 'As ferramentas de estudo estão disponíveis na sua conta. O upgrade para Pro está indisponível.'}
        </p>

        {!isAdmin && isPro && summary.canCancel ? (
          <button
            type="button"
            disabled={cancelPending}
            onClick={() => setConfirmingCancel(true)}
            className="gm-link gm-link--danger"
          >
            {cancelPending ? <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
            Cancelar assinatura
          </button>
        ) : null}
        {cancelError && <p className="gm-feedback" data-state="error" role="alert">{cancelError}</p>}
      </div>

      {confirmingCancel ? (
        <ConfirmDialog
          title="Cancelar assinatura Pro?"
          description="Cancelar agora remove imediatamente o acesso Pro e interrompe cobranças futuras."
          confirmLabel="Cancelar assinatura"
          cancelLabel="Manter Pro"
          variant="danger"
          onConfirm={cancelSubscription}
          onCancel={() => setConfirmingCancel(false)}
        />
      ) : null}
    </section>
  )
}
