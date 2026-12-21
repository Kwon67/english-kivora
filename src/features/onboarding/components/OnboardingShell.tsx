'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { gsap, SplitText, useGSAP } from '@/lib/gsap'
import { duration, ease } from '@/lib/motion-tokens'
import { takeGuideRect } from '@/features/onboarding/lib/stepMotion'

export const ONBOARDING_STAGES = ['Boas-vindas', 'Seu perfil', 'Como começar', 'Seu nível', 'Sua rotina', 'Seu pack'] as const

type OnboardingShellProps = {
  step: number
  totalSteps: number
  title: string
  /** How many words at the end of the title take the olive italic accent. */
  accentWords?: number
  eyebrow?: string
  subtitle?: string
  /** Extra lines under the subtitle, in the header column (a level chip, a time estimate). */
  aside?: ReactNode
  /** The character's note above the title. */
  guide?: ReactNode
  /** A scene above the title on phones, and above the body on wide screens. */
  hero?: ReactNode
  /** split: header beside the body on wide screens. focus: one centred column (the test and its result). */
  layout?: 'split' | 'focus'
  /** Changes when the screen changes without a new title, so the entrance plays again. */
  motionKey?: string
  children: ReactNode
}

function accentTitle(title: string, words: number) {
  if (words <= 0) return title
  const parts = title.split(' ')
  const cut = Math.max(0, parts.length - words)
  const head = parts.slice(0, cut).join(' ')
  const tail = parts.slice(cut).join(' ')
  return head ? <>{head} <em>{tail}</em></> : <em>{tail}</em>
}

/** The first screen comes from the server already readable; later screens are drawn by the client. */
let hydratedEntrance = false

/**
 * Frame for every onboarding screen: stage + progress, a serif title, and the screen's body.
 * One orchestrated entrance per screen (title words rise out of a mask, then the items cascade and their
 * icons draw). Children opt in with `data-ob-item` and `data-ob-draw`. Only transform and opacity move.
 */
export default function OnboardingShell({
  step,
  totalSteps,
  title,
  accentWords = 1,
  eyebrow,
  subtitle,
  aside,
  guide,
  hero,
  layout = 'split',
  motionKey,
  children,
}: OnboardingShellProps) {
  const root = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const key = motionKey ?? title

  useEffect(() => {
    if (step > 1) heading.current?.focus({ preventScroll: true })
  }, [step, key])

  useGSAP(() => {
    const first = !hydratedEntrance
    hydratedEntrance = true
    const scope = root.current
    if (!scope) return
    // A new screen starts at the top, the way a new page would.
    if (!first && window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })

    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const titleNode = scope.querySelector<HTMLElement>('.gm-ob-title')
      const lead = scope.querySelectorAll('.gm-ob-head > :not(.gm-ob-title, .kv-guide)')
      const items = scope.querySelectorAll('[data-ob-item]')
      const icons = scope.querySelectorAll('[data-ob-draw] :is(path, circle, rect, line, polyline)')
      const tl = gsap.timeline({ defaults: { ease: ease.reveal } })

      if (titleNode) {
        // The masks cut whatever leans past a word's box (the dot of an italic i), so they open once the title lands.
        const split = SplitText.create(titleNode, { type: 'words', mask: 'words', wordsClass: 'gm-ob-word', aria: 'auto' })
        // Opened, not reverted: rebuilding the title would replay its marker.
        const openMasks = () => split.masks.forEach((mask) => { (mask as HTMLElement).style.overflow = 'visible' })
        tl.from(split.words, first
          ? { opacity: 0.55, yPercent: 24, duration: duration.title, ease: ease.title, stagger: 0.045, onComplete: openMasks }
          : { yPercent: 110, duration: 0.95, ease: ease.title, stagger: 0.05, onComplete: openMasks }, 0)
      }
      if (lead.length) {
        tl.from(lead, { opacity: first ? 0.55 : 0, y: 12, duration: duration.panel, stagger: 0.07 }, first ? 0.1 : 0.24)
      }
      if (items.length) {
        // Options carry a CSS transition for their press. Left on, it drags every frame and flashes them on arrival.
        gsap.set(items, { transition: 'none' })
        tl.from(items, { opacity: 0, y: 18, duration: 0.72, stagger: 0.065, clearProps: 'opacity,transform,transition' }, first ? 0.2 : 0.32)
      }
      // The character flies from where it stood on the last screen; its note opens once it lands.
      const guideNode = scope.querySelector<HTMLElement>('.gm-ob-section [data-ob-guide]')
      if (guideNode) {
        const from = takeGuideRect()
        const to = guideNode.getBoundingClientRect()
        if (from && to.width) {
          tl.from(guideNode, {
            x: from.left - to.left, y: from.top - to.top, scale: from.width / to.width,
            transformOrigin: '0 0', duration: 0.72, ease: 'expo.out', clearProps: 'transform',
          }, 0)
        } else if (guideNode.closest('.kv-guide')) tl.from(guideNode, { scale: 0.6, opacity: 0, duration: 0.6, ease: 'back.out(1.8)', clearProps: 'opacity,transform' }, 0.05)
        const says = scope.querySelector('.kv-guide-says')
        if (says) tl.from(says, { opacity: 0, x: -10, scale: 0.94, transformOrigin: '0 50%', duration: 0.5, ease: 'back.out(1.7)', clearProps: 'opacity,transform' }, 0.34)
      }
      if (icons.length) tl.from(icons, { drawSVG: '0%', duration: 0.9, ease: ease.out, stagger: 0.02 }, first ? 0.34 : 0.44)
    })
    return () => media.revert()
  }, { scope: root, dependencies: [key], revertOnUpdate: true })

  return (
    <div
      ref={root}
      data-testid="onboarding-wizard"
      data-granola="onboarding"
      data-own-motion
      data-layout={layout}
      className="gm gm-onboarding"
    >
      <div className="gm-ob-progress">
        <p className="gm-ob-stage">
          <span>Etapa {step} de {totalSteps}</span>
          <span aria-hidden className="gm-ob-stage-dot" />
          <span className="gm-ob-stage-name">{ONBOARDING_STAGES[step - 1]}</span>
        </p>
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
      <section aria-labelledby="onboarding-heading" className="gm-ob-section" key={key}>
        {hero ? <div className="gm-ob-hero">{hero}</div> : null}
        <header className="gm-ob-head">
          {guide}
          {eyebrow ? <p className="gm-eyebrow">{eyebrow}</p> : null}
          <h1 id="onboarding-heading" ref={heading} tabIndex={-1} className="gm-display gm-display--md gm-ob-title">
            {accentTitle(title, accentWords)}
          </h1>
          {subtitle ? <p className="gm-sub">{subtitle}</p> : null}
          {aside ? <div className="gm-ob-aside">{aside}</div> : null}
        </header>
        <div className="gm-ob-body">{children}</div>
      </section>
    </div>
  )
}
