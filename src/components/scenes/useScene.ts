'use client'

import type { RefObject } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'

type Build = (timeline: gsap.core.Timeline, select: gsap.utils.SelectorFunc, compact: boolean) => void

/**
 * Plays a scene's entrance once, when it scrolls into view. The markup is the finished picture: with reduced motion, or
 * before the script runs, it is simply there. Parts marked `data-enter` wait hidden for hydration, with a CSS failsafe
 * (refined-motion.css), so nothing flashes in and out.
 */
export function useScene(root: RefObject<HTMLElement | null>, build: Build, dependencies: unknown[] = []) {
  useGSAP(() => {
    const element = root.current
    if (!element) return
    const media = gsap.matchMedia()
    media.add({ motion: '(prefers-reduced-motion: no-preference)', compact: '(max-width: 47.99rem)' }, ({ conditions }) => {
      if (!conditions?.motion) return
      const timeline = gsap.timeline({
        defaults: { ease: 'expo.out', duration: 0.8 },
        scrollTrigger: { trigger: element, start: 'top 90%', once: true },
        // On the first screen the page is still opening; the scene waits for its own panel to land.
        delay: element.getBoundingClientRect().top < window.innerHeight ? 0.45 : 0.1,
      })
      build(timeline, gsap.utils.selector(element), Boolean(conditions.compact))
    })
    element.setAttribute('data-scene-ready', 'true')
    return () => media.revert()
  }, { scope: root, dependencies, revertOnUpdate: true })
}

/** Counts a number up inside `element` as part of a timeline and leaves the server's text exactly as it was. */
export function countIn(timeline: gsap.core.Timeline, element: Element | null | undefined, value: number, at: gsap.Position) {
  if (!element || value <= 0) return
  const original = element.textContent
  const counter = { value: 0 }
  timeline.to(counter, {
    value, duration: Math.min(1.2, 0.6 + value * 0.006), ease: 'power3.out',
    onUpdate: () => { element.textContent = Math.round(counter.value).toLocaleString('pt-BR') },
    onComplete: () => { element.textContent = original },
  }, at)
}
