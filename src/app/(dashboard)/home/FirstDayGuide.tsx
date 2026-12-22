'use client'

import Display from '@/components/ui/Display'
import NextStep from '@/components/ui/NextStep'
import DayScene, { type DayTime } from '@/features/home/components/DayScene'
import { firstDayPath } from '@/features/home/lib/dayPath'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowRight, BookOpen, Brain, Check, PenLine, type LucideIcon } from 'lucide-react'
import TopicMark from '@/components/ui/TopicMark'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import type { FirstDayPlan } from '@/features/onboarding/lib/firstDayPlan'

/** Aprender, praticar e relembrar: cada passo mostra o ícone do que ele faz. */
const STEP_ICONS: Record<string, LucideIcon> = { learn: BookOpen, practice: PenLine, recall: Brain }

type FirstDayGuideProps = {
  plan: FirstDayPlan
  firstName?: string | null
  /** A luz sobre a colina, pela hora do dia. */
  time: DayTime
  /** O personagem do membro, ao lado do título. */
  companion?: ReactNode
}

/** Usernames são gravados como o usuário digitou ("armando"), e abrem a frase do título. */
function toDisplayName(name: string | null | undefined): string | null {
  const trimmed = name?.trim()
  if (!trimmed) return null
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
}

/**
 * Uma ação por vez, no mesmo desenho do Início: a colina do dia com os três passos e o que fazer agora no chão dela. Os passos feitos e os travados continuam visíveis, mais claros, para o usuário
 * enxergar que existe um fim, sem disputar atenção com o passo atual.
 */
export default function FirstDayGuide({ plan, firstName, time, companion }: FirstDayGuideProps) {
  const { steps, nextStep, doneCount, totalMinutes } = plan
  const displayName = toDisplayName(firstName)

  return <>
    <header className="kh-hero--mate" data-testid="first-day-guide">
      <p className="gm-eyebrow">Dia 1 · {doneCount} de {steps.length} passos</p>
      <Display>{displayName ? <>{displayName}, seus primeiros <em>{totalMinutes} minutos.</em></> : <>Seus primeiros <em>{totalMinutes} minutos.</em></>}</Display>
      <p className="gm-sub">Três passos curtos, um de cada vez.</p>
      {companion}
    </header>

    {nextStep ? <DayScene path={firstDayPath(plan)} time={time} label={`Seu primeiro dia: ${doneCount} de ${steps.length} passos feitos`}>
      <NextStep id="first-day-step" tag={doneCount === 0 ? 'Comece por aqui' : doneCount === steps.length - 1 ? 'Último passo' : 'Próximo passo'} title={nextStep.title} copy={nextStep.description}>
        <Link href={nextStep.href} transitionTypes={navForwardTransitionTypes} prefetch={false} className="g-pill" data-testid="first-day-cta">{nextStep.cta}<ArrowRight size={18} aria-hidden="true" /></Link>
      </NextStep>
    </DayScene> : null}

    <section aria-label="Passos do primeiro dia">
      <ol className="gm-rows gm-rows--paper">
        {steps.map(step => {
          const state = step.done ? 'done' : nextStep?.id === step.id ? 'current' : step.locked ? 'locked' : 'open'
          return <li key={step.id} className="gm-row" data-state={state}>
            <TopicMark icon={step.done ? Check : STEP_ICONS[step.id] ?? BookOpen} />
            <span><span className="gm-row-title">{step.title}</span><span className="gm-row-meta">{step.description}</span></span>
            <span className="gm-row-end">{step.minutes} min</span>
          </li>
        })}
      </ol>
      <p className="gm-note">As frases de hoje voltam em 1 e em 10 minutos. É de propósito: lembrar pouco antes de esquecer é o que fixa de verdade.</p>
    </section>
  </>
}
