import { supplierNotice } from '@/lib/legal'
import Display from '@/components/ui/Display'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight, ArrowUpRight, BookOpen, Layers, MessagesSquare, Route, Trophy, Zap, type LucideIcon } from 'lucide-react'
import TopicMark from '@/components/ui/TopicMark'
import { createClient } from '@/lib/supabase/server'
import { getProAccess } from '@/features/billing/lib/proGate'
import { getBillingSummary } from '@/features/billing/lib/billingSummary'
import { FREE_FEATURES, PRO_FEATURES, PRO_PLAN } from '@/features/billing/lib/proPlan'
import TalkPreview from '@/features/tutor/components/TalkPreview'
import { billingIsConfigured, reconcileProCheckouts } from '@/features/billing/providers/stripe'
import SubscribeProButton from '@/features/billing/components/SubscribeProButton'

export const metadata: Metadata = { title: 'Kivora Pro' }
export const dynamic = 'force-dynamic'

function formatDate(value: string | null) {
  if (!value) return null
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'America/Maceio' }).format(new Date(value))
}

const FEATURE_LINKS = { 'Tutor de IA': '/tutor', 'Blitz com IA': '/blitz' } as const
const FEATURE_ICONS: Record<string, LucideIcon> = {
  'Tutor de IA': MessagesSquare,
  'Blitz com IA': Zap,
  'Flashcards e revisão espaçada': Layers,
  'Trilhas do A1 ao C2': Route,
  'Blitz padrão e ranking semanal': Trophy,
  'Dicionário e progresso': BookOpen,
}

export default async function ProPage({ searchParams }: { searchParams: Promise<{ checkout?: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login?next=/pro')

  const returning = (await searchParams).checkout === 'retorno'
  let access = await getProAccess(user.id)
  let paymentPending = false

  // Ask Stripe whether a recent checkout of this person was paid: on the way back from the
  // payment page, and also on any later visit, for someone who closed the tab before coming back.
  if (!access.pro) {
    const result = await reconcileProCheckouts(user.id).catch(() => {
      console.error('Pro checkout reconcile failed')
      return { granted: false, pending: true }
    })
    if (result.granted) access = { pro: true, via: 'subscription' }
    paymentPending = returning && !result.granted && result.pending
  }

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  const summary = access.pro ? await getBillingSummary(user.id, profile?.role ?? null) : null
  const justJoined = returning && access.pro

  if (access.pro) {
    const renewal = formatDate(summary?.currentPeriodEnd ?? null)
    return (
      <div className="gm gm-pro" data-granola="pro">
        <header>
          <p className="gm-eyebrow">Kivora Pro</p>
          <Display>{justJoined ? <>Pronto, você é <em>Pro.</em></> : <>Seu Pro está <em>ativo.</em></>}</Display>
          <p className="gm-sub">
            {access.via === 'admin'
              ? 'Sua conta administrativa já tem todos os recursos liberados.'
              : summary?.cancelAtPeriodEnd
                ? `Você cancelou a renovação. O Pro continua liberado${renewal ? ` até ${renewal}` : ' até o fim do mês pago'}.`
                : `O tutor de IA e o Blitz com IA estão liberados.${renewal ? ` A próxima cobrança de ${PRO_PLAN.priceLabel} é em ${renewal}.` : ''}`}
          </p>
          {access.via === 'subscription' ? (
            <Link href="/settings#subscription" className="gm-link gm-pro-manage">Gerenciar assinatura</Link>
          ) : null}
        </header>
        <section aria-labelledby="pro-open">
          <div className="gm-section-head"><h2 id="pro-open">Comece por aqui</h2></div>
          <ul className="gm-rows" role="list">
            {PRO_FEATURES.map(feature => (
              <li key={feature.title}>
                <Link href={FEATURE_LINKS[feature.title]} className="gm-row">
                  <TopicMark icon={FEATURE_ICONS[feature.title] ?? BookOpen} />
                  <span className="gm-row-copy">
                    <span className="gm-row-title">{feature.title}</span>
                    <span className="gm-row-meta">{feature.text}</span>
                  </span>
                  <ArrowUpRight className="gm-row-arrow" size={17} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    )
  }

  const available = billingIsConfigured()
  return (
    <div className="gm gm-pro" data-granola="pro">
      <header>
        <p className="gm-eyebrow">Kivora Pro</p>
        <Display>Fale inglês com <em>a IA.</em></Display>
        <p className="gm-sub">O Pro libera o tutor de conversação e o Blitz com frases criadas na hora para o seu nível. O resto do Kivora continua grátis.</p>
      </header>

      {paymentPending ? (
        <p className="gm-pro-pending" role="status">
          Ainda não recebemos a confirmação do pagamento. Se você concluiu agora, ela costuma chegar em alguns instantes.
          Se o valor saiu do seu cartão e o Pro não aparecer, <Link href="/contato" className="gm-link">fale com a gente</Link>.{' '}
          <Link href="/pro?checkout=retorno" className="gm-link">Verificar de novo</Link>
        </p>
      ) : null}

      <TalkPreview />

      <section className="gm-pro-offer" aria-labelledby="pro-price">
        <p className="gm-prompt-label">Assinatura mensal</p>
        <p id="pro-price" className="gm-pro-price">
          <span className="gm-pro-price-value">{PRO_PLAN.priceLabel}</span>
          <span className="gm-pro-price-period">{PRO_PLAN.periodLabel}</span>
        </p>
        <ul className="gm-pro-checks" role="list">
          {PRO_FEATURES.map(feature => <li key={feature.title}><strong>{feature.title}.</strong> {feature.text}</li>)}
        </ul>
        <p className="gm-note">{supplierNotice()}</p>
        <SubscribeProButton disabled={!available} />
        {available ? (
          <>
            <p className="gm-note">
              Você vai para a página segura da Stripe, empresa de pagamentos, para pagar.
              O Kivora não vê nem guarda os dados do seu cartão. Depois de pagar, você volta para cá com o Pro liberado.
            </p>
            <p className="gm-note">
              {PRO_PLAN.priceLabel} hoje e no mesmo dia de cada mês. Cancele quando quiser em Configurações,
              e o Pro segue até o fim do mês pago.{' '}
              <Link href="/terms" className="gm-link">Termos de uso</Link>{' · '}
              <Link href="/contato" className="gm-link">Fale com a gente</Link>
            </p>
          </>
        ) : (
          <p className="gm-note">A assinatura abre em breve. Enquanto isso, todo o plano grátis segue liberado.</p>
        )}
      </section>

      <section aria-labelledby="pro-free">
        <div className="gm-section-head"><h2 id="pro-free">Continua grátis</h2></div>
        <ul className="gm-rows" role="list">
          {FREE_FEATURES.map(feature => (
            <li key={feature} className="gm-row">
              <TopicMark icon={FEATURE_ICONS[feature] ?? BookOpen} />
              <span className="gm-row-copy"><span className="gm-row-title">{feature}</span></span>
              <span />
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Perguntas">
        <details className="gm-fold">
          <summary>Quando sou cobrado?</summary>
          <p>Na assinatura e depois a cada mês, no mesmo dia. O valor é {PRO_PLAN.priceLabel}.</p>
        </details>
        <details className="gm-fold">
          <summary>Quem faz a cobrança?</summary>
          <p>A Stripe, uma empresa de pagamentos usada por milhões de lojas no mundo, cobra em nome do Kivora English. Você paga na página deles, num endereço checkout.stripe.com, e o número do cartão nunca passa pelo Kivora.</p>
        </details>
        <details className="gm-fold">
          <summary>E se eu pagar e o Pro não aparecer?</summary>
          <p>Abra esta página de novo: ela confere o pagamento direto com a Stripe e libera o Pro na hora. Se mesmo assim não liberar, <Link href="/contato" className="gm-link">fale com a gente</Link> e a gente resolve.</p>
        </details>
        <details className="gm-fold">
          <summary>Como cancelo?</summary>
          <p>Em Configurações, na parte de assinatura. Nada mais é cobrado e o Pro fica liberado até o fim do mês que você já pagou.</p>
        </details>
        <details className="gm-fold">
          <summary>E se eu me arrepender?</summary>
          <p>Na contratação online, você tem 7 dias pra desistir e recebe o valor de volta, sem explicar o motivo. É só pedir o reembolso pelo <Link href="/contato" className="gm-link">contato</Link>. Os detalhes estão nos <Link href="/terms" className="gm-link">Termos de uso</Link>.</p>
        </details>
        <details className="gm-fold">
          <summary>O que acontece com meu progresso?</summary>
          <p>Fica tudo na sua conta, com ou sem Pro. Seus cards, trilhas e packs salvos não somem.</p>
        </details>
      </section>

      <nav className="gm-foot" aria-label="Voltar">
        <Link href="/home" className="gm-link">Voltar para a revisão <ArrowRight size={15} aria-hidden="true" /></Link>
      </nav>
    </div>
  )
}
