'use client'

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import { cssEnter, easeOutExpo } from './cssEnter'
import Scenery, { type SceneName } from './Scenery'
import styles from './KivoraLanding.module.css'

export type StoryStep = { id: string; label: string; icon: LucideIcon; title: string; text: string; scene: SceneName; window: string; demo: ReactNode }

/**
 * Sticky step list on the left, scene cards on the right. Each card rises and
 * its landscape drifts in layers while it crosses the viewport.
 */
export default function FeatureStory({ steps }: { steps: StoryStep[] }) {
  const root = useRef<HTMLDivElement>(null)
  const nav = useRef<HTMLElement>(null)
  const [active, setActive] = useState(steps[0].id)
  const [marker, setMarker] = useState<{ y: number, height: number, ready: boolean } | null>(null)
  const lite = useLandingLite()

  useEffect(() => {
    const items = root.current?.querySelectorAll<HTMLElement>('[data-story-step]')
    if (!items?.length) return
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id.replace('etapa-', ''))
    }, { rootMargin: '-45% 0px -50% 0px' })
    items.forEach(item => observer.observe(item))
    return () => observer.disconnect()
  }, [])

  // The highlight behind the step list glides to the step being read. Only its position changes (a CSS transition on
  // transform), so it runs on the compositor; its height is measured, never animated.
  useLayoutEffect(() => {
    const list = nav.current
    if (!list) return
    const place = () => {
      const link = list.querySelector<HTMLElement>('a[aria-current]')
      if (!link || !link.offsetHeight) return
      const y = link.getBoundingClientRect().top - list.getBoundingClientRect().top
      setMarker(current => ({ y, height: link.offsetHeight, ready: Boolean(current) }))
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(list)
    return () => observer.disconnect()
  }, [active])

  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    media.add({ wide: '(min-width: 1024px)', motion: '(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)' }, context => {
      // Scroll-scrubbed motion runs here only on mouse screens. Touch screens get the same motion from CSS
      // scroll-driven animation (KivoraLanding.module.css), which keeps up with a 120 Hz scroll; a JS scrub runs at 60 Hz on iPhone Safari.

      const { wide, motion } = context.conditions as { wide: boolean; motion: boolean }
      if (!motion) return
      // Each step's line in the list fills as its scene is read, so the list doubles as a progress bar.
      if (wide) {
        root.current!.dataset.scrub = ''
        const fills = gsap.utils.toArray<HTMLElement>('[data-story-fill]', root.current)
        gsap.utils.toArray<HTMLElement>('[data-story-step]', root.current).forEach((step, index) => {
          gsap.fromTo(fills[index], { scaleX: 0 }, {
            scaleX: 1, ease: 'none', force3D: true,
            scrollTrigger: { trigger: step, start: 'top 55%', end: 'bottom 55%', scrub: .4 },
          })
        })
      }
      for (const card of gsap.utils.toArray<HTMLElement>('[data-scene-card]', root.current)) {
        const select = gsap.utils.selector(card)
        gsap.timeline({ defaults: { force3D: true }, scrollTrigger: { trigger: card, start: 'top bottom', end: 'bottom top', scrub: .7 } })
          .fromTo(card, { scale: .9, y: 40 }, { scale: 1, y: 0, ease: 'power2.out', duration: .4 }, 0)
          .fromTo(select('[data-depth="sun"]'), { y: 60 }, { y: -30, ease: 'none', duration: 1 }, 0)
          .fromTo(select('[data-depth="far"]'), { y: 30 }, { y: -12, ease: 'none', duration: 1 }, 0)
          .fromTo(select('[data-depth="near"]'), { y: -10 }, { y: 26, ease: 'none', duration: 1 }, 0)
          // Small screens show the whole window, so it only settles into place instead of running past the edge.
          .fromTo(select('[data-scene-window]'), { y: wide ? 70 : 36 }, wide ? { y: -24, ease: 'none', duration: 1 } : { y: 0, ease: 'power2.out', duration: .45 }, 0)
      }
    })
    // Touch screens: each card settles in once as it arrives, its painted layers landing one after another
    // like a parallax played on a clock. Browser-run animations, so the iPhone plays them at 120 Hz.
    media.add('(prefers-reduced-motion: no-preference) and (hover: none)', () => {
      const cleanups: (() => void)[] = []
      for (const card of gsap.utils.toArray<HTMLElement>('[data-scene-card]', root.current)) {
        const select = gsap.utils.selector(card)
        const enter = (targets: Array<HTMLElement | SVGElement>, from: string, duration: number, delay: number, opacity?: number) =>
          cleanups.push(cssEnter(targets, { from, duration, delay, opacity, ease: easeOutExpo, trigger: card, start: 'top 88%' }))
        // Three layers per card, not six: every moving layer inside a rounded, clipped card is one more surface the
        // phone has to paint as the card arrives, and that is where Safari drops frames.
        enter([card], 'translate3d(0, 56px, 0) scale(.92)', 1.4, 0)
        enter(select('[data-depth="near"]'), 'translate3d(0, 48px, 0)', 1.6, .08)
        enter(select('[data-scene-window]'), 'translate3d(0, 90px, 0) rotate(-2deg)', 1.5, .22, 0)
      }
      return () => cleanups.forEach(cleanup => cleanup())
    })
    return () => {
      media.revert()
      if (root.current) delete root.current.dataset.scrub
    }
  }, { scope: root, dependencies: [lite], revertOnUpdate: true })

  return (
    <div ref={root} className={styles.story}>
      <nav ref={nav} className={styles.storyNav} aria-label="Etapas da prática">
        {marker && (
          <span className={styles.storyMarker} data-ready={marker.ready || undefined} aria-hidden="true"
            style={{ '--y': `${marker.y}px`, height: marker.height } as CSSProperties} />
        )}
        <ol>
          {steps.map(step => (
            <li key={step.id}>
              <a href={`#etapa-${step.id}`} aria-current={active === step.id ? 'step' : undefined}>
                <step.icon className={styles.storyIcon} size={18} strokeWidth={1.7} aria-hidden="true" />{step.label}
                <span className={styles.storyFill} data-story-fill aria-hidden="true" />
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className={styles.storySteps}>
        {steps.map(step => (
          <article key={step.id} id={`etapa-${step.id}`} data-story-step className={styles.storyStep}>
            <p className={styles.storyLabel} data-rise>{step.label}</p>
            <h3 data-rise=".06">{step.title}</h3>
            <p data-rise=".12">{step.text}</p>
            <div data-scene-card className={styles.sceneCard}>
              <Scenery name={step.scene} />
              <div data-scene-window className={styles.sceneWindow}>
                <div className={styles.windowBar} aria-hidden="true"><i /><i /><i /><span>{step.window}</span></div>
                <div className={styles.sceneDemo}>{step.demo}</div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
