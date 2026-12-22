import Link from 'next/link'
import { ArrowRight, CreditCard } from 'lucide-react'
import { getSubscriptionAlert } from '@/features/billing/lib/subscriptionAlert'

function formatDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'long',
    timeZone: 'America/Maceio',
  }).format(new Date(value))
}

export default async function SubscriptionAlert() {
  const alert = await getSubscriptionAlert()
  if (!alert) return null

  const grace = alert.kind === 'grace'
  return (
    <aside role="status" className="subscription-alert" data-grace={grace || undefined}>
      <CreditCard aria-hidden="true" />
      <div>
        <p className="subscription-alert-title">{grace ? 'Pagamento pendente' : 'Sua assinatura renova em breve'}</p>
        <p>
          {grace
            ? `Regularize até ${formatDate(alert.graceDate)} para manter o acesso Pro.`
            : `A próxima cobrança será em ${formatDate(alert.renewalDate)}. Confira seu método de pagamento.`}
        </p>
        <Link href="/settings">Ver assinatura <ArrowRight aria-hidden="true" /></Link>
      </div>
    </aside>
  )
}

