import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { PRO_PLAN } from '@/features/billing/lib/proPlan'

const COPY = {
  tutor: {
    title: <>O tutor é <em>Pro.</em></>,
    text: 'Converse por voz ou texto em situações reais. O tutor responde, corrige com leveza e deixa uma dica a cada turno.',
  },
  blitz: {
    title: <>Blitz com IA é <em>Pro.</em></>,
    text: 'Cada partida ganha frases novas, criadas na hora para o seu nível. O Blitz padrão continua liberado.',
  },
} as const

/** Shown in place of a Pro feature. The server already refuses the feature itself; this only explains. */
export default function ProLock({ feature, backHref, backLabel }: { feature: keyof typeof COPY; backHref?: string; backLabel?: string }) {
  const copy = COPY[feature]
  return (
    <section className="gm-pro-lock" aria-labelledby={`pro-lock-${feature}`}>
      <p className="gm-eyebrow">Kivora Pro</p>
      <h2 id={`pro-lock-${feature}`} className="gm-display gm-display--md">{copy.title}</h2>
      <p className="gm-sub">{copy.text}</p>
      <p className="gm-pro-lock-price">
        <span>{PRO_PLAN.priceLabel}</span> {PRO_PLAN.periodLabel}, cancele quando quiser.
      </p>
      <div className="gm-actions">
        <Link href="/pro" className="g-pill">Conhecer o Pro <ArrowRight size={17} aria-hidden="true" /></Link>
        {backHref ? <Link href={backHref} className="gm-link">{backLabel || 'Voltar'}</Link> : null}
      </div>
    </section>
  )
}
