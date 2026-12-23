import './first-steps.css'
import type { CSSProperties } from 'react'
import Link from 'next/link'
import { ArrowRight, Compass, Play, Route } from 'lucide-react'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'

export const ONBOARDING_STEPS = [
  { title: 'Escolha um pack', description: 'Um assunto que você quer usar logo.', icon: Compass },
  { title: 'Siga sua trilha', description: 'Cada lição vira uma parada no seu caminho.', icon: Route },
  { title: 'Pratique', description: 'Ouça, fale e escreva as frases do pack.', icon: Play },
] as const

type OnboardingChecklistProps = {
  variant?: 'panel' | 'tile'
  secondaryHref?: string
  secondaryLabel?: string
  showTertiary?: boolean
}

export default function OnboardingChecklist({
  secondaryHref,
  secondaryLabel = 'Ver minha trilha',
  showTertiary = false,
}: OnboardingChecklistProps) {
  return (
    <section data-testid="onboarding-checklist" className="k-start" aria-labelledby="first-steps-title">
      <h2 id="first-steps-title">Comece sua trilha em <em>3 passos</em></h2>
      <ol className="k-start-steps">
        {ONBOARDING_STEPS.map(({ title, description, icon: Icon }, index) => (
          <li key={title} style={{ '--i': index } as CSSProperties}>
            <Icon aria-hidden="true" />
            <div><strong>{title}</strong><span>{description}</span></div>
          </li>
        ))}
      </ol>
      <div className="gm-actions">
        <Link href="/explore" transitionTypes={navForwardTransitionTypes} prefetch={false} className="g-pill">
          Explorar coleções
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
        {secondaryHref ? <Link href={secondaryHref} transitionTypes={navForwardTransitionTypes} prefetch={false} className="gm-link">{secondaryLabel}</Link> : null}
        {showTertiary ? (
          <>
            <Link href="/review" transitionTypes={navForwardTransitionTypes} prefetch={false} className="gm-link">Revisar</Link>
            <Link href="/blitz" transitionTypes={navForwardTransitionTypes} prefetch={false} className="gm-link">Blitz</Link>
          </>
        ) : null}
      </div>
    </section>
  )
}
