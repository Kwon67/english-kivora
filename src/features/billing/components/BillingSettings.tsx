'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, CreditCard, Loader2 } from 'lucide-react'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { withdrawProAction, cancelProSubscriptionAction, openBillingPortalAction } from '@/app/billing-actions'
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
  const [portalPending, setPortalPending] = useState(false)
  const [portalError, setPortalError] = useState('')
  const [withdraw, setWithdraw] = useState(false)
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState('')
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
    notify.success('Assinatura cancelada. Nada mais será cobrado.')
    window.location.reload()
  }

  // Stripe's own page: change the card, see invoices, cancel or resume. A redirect means it opened.
  async function openPortal() {
    setPortalPending(true)
    setPortalError('')
    const result = await openBillingPortalAction()
    setPortalPending(false)
    if (result?.error) setPortalError(result.error)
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
              : isPro && summary.cancelAtPeriodEnd
                ? `Cancelada. O Pro continua liberado${formatDate(summary.currentPeriodEnd) ? ` até ${formatDate(summary.currentPeriodEnd)}` : ' até o fim do mês pago'}, sem novas cobranças.`
                : isPro
                  ? `Renova em ${formatDate(summary.currentPeriodEnd) || 'cada mês'} por R$ 29,90, cobrado pela Stripe. Você pode cancelar quando quiser.`
                  : 'Flashcards, trilhas e Blitz padrão estão liberados. O tutor de IA e o Blitz com IA fazem parte do Pro.'}
        </p>
        {!isAdmin && !isPro ? (
          <Link href="/pro" className="gm-link">Conhecer o Pro <ArrowRight size={15} aria-hidden="true" /></Link>
        ) : null}

        <p className="gm-setting-desc"><Link className="underline" href="/terms">Termos de uso</Link> · <Link className="underline" href="/privacy">Privacidade e métricas</Link> · <Link className="underline" href="/contato">Atendimento</Link></p>
        {!isAdmin && summary.canManage ? (
          <button
            type="button"
            disabled={portalPending}
            onClick={openPortal}
            className="gm-link"
          >
            {portalPending
              ? <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              : <CreditCard size={15} aria-hidden="true" />}
            Trocar cartão e ver faturas
          </button>
        ) : null}
        {portalError && <p className="gm-feedback" data-state="error" role="alert">{portalError}</p>}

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
        {summary.canManage && (
          <>
            <p className="gm-setting-desc">Desistência em até 7 dias da contratação, com reembolso integral.
              Para outras solicitações ou se houver erro, <Link className="underline" href="/contato">fale com o atendimento</Link>.</p>
            <button type="button" className="gm-link" disabled={busy} onClick={() => setWithdraw(true)}>
              {busy ? 'Enviando pedido…' : 'Desistir e solicitar reembolso'}
            </button>
            {withdraw && <ConfirmDialog title="Desistir do Pro?" variant="danger"
              description="Se estiver dentro do prazo, pediremos a devolução pelo cartão original e encerraremos a assinatura e o acesso Pro."
              confirmLabel="Confirmar desistência" cancelLabel="Voltar" onCancel={() => setWithdraw(false)}
              onConfirm={async () => {
                setWithdraw(false)
                setBusy(true)
                try { setReceipt(await withdrawProAction()) }
                catch { setReceipt('Confirme seu pedido com o atendimento.') }
                finally { setBusy(false) }
              }} />}
          </>
        )}
        {receipt && <p className="gm-note" role="status">{receipt}</p>}
        {cancelError && <p className="gm-feedback" data-state="error" role="alert">{cancelError}</p>}
      </div>

      {confirmingCancel ? (
        <ConfirmDialog
          title="Cancelar assinatura Pro?"
          description="Nada mais será cobrado. O Pro continua liberado até o fim do mês que você já pagou."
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
