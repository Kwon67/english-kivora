'use client'

import { useEffect, useRef, type ReactNode } from 'react'

type OnboardingShellProps = {
  step: number
  totalSteps: number
  title: string
  subtitle?: string
  children: ReactNode
}

/** The last word of each step title takes the olive italic accent and its lime marker. */
function accentTitle(title: string) {
  const cut = title.lastIndexOf(' ')
  if (cut < 0) return <em>{title}</em>
  return <>{title.slice(0, cut + 1)}<em>{title.slice(cut + 1)}</em></>
}

export default function OnboardingShell({
  step,
  totalSteps,
  title,
  subtitle,
  children,
}: OnboardingShellProps) {
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (step > 1) heading.current?.focus()
  }, [step, title])

  return (
    <div data-testid="onboarding-wizard" data-granola="onboarding" className="gm gm-onboarding">
      <div className="gm-ob-progress">
        <p className="gm-eyebrow">Etapa {step} de {totalSteps}</p>
        <div
          className="gm-ob-segments"
          role="progressbar"
          aria-label="Progresso da configuração"
          aria-valuemin={0}
          aria-valuemax={totalSteps}
          aria-valuenow={step}
        >
          {Array.from({ length: totalSteps }, (_, index) => (
            <span key={index} data-state={index + 1 < step ? 'done' : index + 1 === step ? 'current' : 'next'} />
          ))}
        </div>
      </div>
      <section aria-labelledby="onboarding-heading" key={title}>
        <h1 id="onboarding-heading" ref={heading} tabIndex={-1} className="gm-display gm-display--md">{accentTitle(title)}</h1>
        {subtitle && <p className="gm-sub">{subtitle}</p>}
        <div className="gm-ob-body">{children}</div>
      </section>
    </div>
  )
}
