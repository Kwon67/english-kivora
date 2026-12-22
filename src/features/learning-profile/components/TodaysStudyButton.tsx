'use client'

import Link from 'next/link'
import { useState, type CSSProperties } from 'react'
import {
  ArrowRight,
  BookOpen,
  Brain,
  ChevronDown,
  MessageCircle,
  Play,
  Target,
  Video,
  X,
  Zap,
} from 'lucide-react'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/shadcn/dialog'
import LearningResourceLink from '@/features/learning-profile/components/LearningResourceLink'
import {
  getLearningFocusLabel,
  type LearningProfilePlan,
  type LearningProfileRecommendation,
} from '@/features/learning-profile/lib/learningProfile'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'

type TodayPrimaryAction = {
  href: string
  label: string
  title: string
  description: string
}

type TodaysStudyButtonProps = {
  primaryAction: TodayPrimaryAction
  plan: LearningProfilePlan
}

const triggerButtonClass = 'gm-link'

function ActionIcon({
  href,
  id,
  className,
  strokeWidth,
}: {
  href: string
  id?: string
  className: string
  strokeWidth?: number
}) {
  if (href.includes('/review') || id === 'review' || id === 'problem-words') {
    return <Brain className={className} strokeWidth={strokeWidth} />
  }
  if (href.includes('/blitz'))
    return <Zap className={className} strokeWidth={strokeWidth} />
  if (href.includes('/tutor'))
    return <MessageCircle className={className} strokeWidth={strokeWidth} />
  if (href.includes('youtube.com'))
    return <Video className={className} strokeWidth={strokeWidth} />
  if (href.includes('/play') || href.includes('#trilha')) {
    return <BookOpen className={className} strokeWidth={strokeWidth} />
  }
  return <Target className={className} strokeWidth={strokeWidth} />
}

function ResourceIcon({
  resource,
  className,
  strokeWidth,
}: {
  resource: LearningProfileRecommendation
  className: string
  strokeWidth?: number
}) {
  if (resource.kind === 'video' || resource.href.includes('youtube.com')) {
    return <Video className={className} strokeWidth={strokeWidth} />
  }
  if (resource.kind === 'shadowing' || resource.kind === 'listening') {
    return <Play className={className} strokeWidth={strokeWidth} />
  }
  if (resource.href.includes('/tutor')) {
    return <MessageCircle className={className} strokeWidth={strokeWidth} />
  }
  return <BookOpen className={className} strokeWidth={strokeWidth} />
}

export default function TodaysStudyButton({
  primaryAction,
  plan,
}: TodaysStudyButtonProps) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className={triggerButtonClass}>
          Ver meu plano de estudo
        </button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="tsp flex max-w-[min(38rem,calc(100%-20px))] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(38rem,calc(100%-2rem))]"
      >
        <header className="tsp-head">
          <DialogTitle className="tsp-heading">
            Seu estudo <em>de hoje.</em>
          </DialogTitle>
          <DialogClose className="tsp-close" aria-label="Fechar plano de estudo">
            <X className="h-[18px] w-[18px]" aria-hidden="true" strokeWidth={1.75} />
          </DialogClose>
        </header>
        <div className="tsp-scroll">
          <div className="tsp-body">
            <section className="tsp-lead">
              <ActionIcon href={primaryAction.href} className="tsp-lead-icon" strokeWidth={1} />
              <p className="tsp-sticker">Prioridade agora</p>
              <h3 className="tsp-title">{primaryAction.title}</h3>
              <p className="tsp-text">{primaryAction.description}</p>
              <Link
                href={primaryAction.href}
                transitionTypes={navForwardTransitionTypes}
                prefetch={false}
                className="tsp-pill"
                onClick={() => setOpen(false)}
              >
                {primaryAction.label}
                <span className="tsp-pill-arrow" aria-hidden="true">
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </span>
              </Link>
            </section>

            <section className="tsp-card">
              <p className="tsp-label">{getLearningFocusLabel(plan.stage)}</p>
              <h3 className="tsp-title">{plan.headline}</h3>
              <p className="tsp-text">{plan.summary}</p>
              <ul className="tsp-tags" aria-label="Foco de hoje">
                {plan.focusAreas.map((area) => (
                  <li key={area}>{area}</li>
                ))}
              </ul>
            </section>

            <section className="tsp-card">
              <h3 className="tsp-title">Faça nesta <em>ordem.</em></h3>
              <ol className="tsp-steps">
                {plan.studySteps.map((step, index) => (
                  <li key={step} style={{ '--i': index } as CSSProperties}>{step}</li>
                ))}
              </ol>
            </section>

            {plan.resources.length > 0 ? (
              <section className="tsp-card">
                <h3 className="tsp-title">Conteúdo <em>recomendado.</em></h3>
                <div className="tsp-resources">
                  {plan.resources.map((resource) => (
                    <LearningResourceLink
                      key={resource.id}
                      resource={resource}
                      stage={plan.stage}
                      level={plan.level}
                      className="tsp-resource"
                    >
                      <ResourceIcon resource={resource} className="tsp-resource-icon" strokeWidth={1.5} />
                      <span className="min-w-0 flex-1">
                        <span className="tsp-resource-title">{resource.title}</span>
                        <span className="tsp-resource-text">{resource.description}</span>
                      </span>
                      <ArrowRight className="tsp-resource-arrow" strokeWidth={1.5} aria-hidden="true" />
                    </LearningResourceLink>
                  ))}
                </div>
              </section>
            ) : null}

            <details className="tsp-why">
              <summary>
                Por que essa sugestão?
                <ChevronDown size={18} strokeWidth={1.6} aria-hidden="true" />
              </summary>
              <ul>
                {plan.signals.map((signal) => (
                  <li key={signal}>{signal}</li>
                ))}
              </ul>
            </details>

            {/* The footer link repeats the priority CTA whenever the plan resolves to the
                    same place, which is the common case — then "Fechar" is all that is left to do. */}
            <div className="tsp-foot">
              <DialogClose className="tsp-pill tsp-pill--ghost">Fechar</DialogClose>
              {plan.primaryAction.href !== primaryAction.href ? (
                <Link
                  href={plan.primaryAction.href}
                  transitionTypes={navForwardTransitionTypes}
                  prefetch={false}
                  className="tsp-pill tsp-pill--ghost"
                  onClick={() => setOpen(false)}
                >
                  <ActionIcon
                    href={plan.primaryAction.href}
                    id={plan.primaryAction.id}
                    className="h-4 w-4"
                  />
                  {plan.primaryAction.actionLabel}
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
