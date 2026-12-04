'use client'

import { useRef, type ReactNode } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import { cssEnter, easeOutExpo } from './cssEnter'

/** Moves the painted layers inside it at different speeds while it scrolls past. The sun rises. */
export default function ParallaxScene({ className, children }: { className?: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const lite = useLandingLite()

  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
      // Scroll-scrubbed motion runs here only on mouse screens. Touch screens get the same motion from CSS
      // scroll-driven animation (KivoraLanding.module.css), which keeps up with a 120 Hz scroll; a JS scrub runs at 60 Hz on iPhone Safari.
      const select = gsap.utils.selector(root)
      gsap.timeline({ defaults: { force3D: true }, scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom 60%', scrub: .9 } })
        .fromTo(select('[data-depth="sun"]'), { y: 150 }, { y: 0, ease: 'none' }, 0)
        .fromTo(select('[data-depth="far"]'), { y: 50 }, { y: 0, ease: 'none' }, 0)
        .fromTo(select('[data-depth="mid"]'), { y: 30 }, { y: 0, ease: 'none' }, 0)
        .fromTo(select('[data-depth="near"]'), { y: 10 }, { y: 0, ease: 'none' }, 0)
    })
    // Touch screens: the scene rises once on a clock as it comes in (CSS transitions, so 120 Hz on iPhone),
    // the sun last and slowest, then the sky keeps breathing on its own (see .scenery in the CSS).
    media.add('(prefers-reduced-motion: no-preference) and (hover: none)', () => {
      const select = gsap.utils.selector(root)
      const rise = (depth: string, distance: number, duration: number, delay: number) => cssEnter(select(`[data-depth="${depth}"]`), {
        from: `translate3d(0, ${distance}px, 0)`, duration, delay, ease: easeOutExpo, trigger: root.current!, start: 'top 88%',
      })
      const cleanups = [rise('near', 24, 1.3, 0), rise('mid', 60, 1.6, .06), rise('far', 110, 2, .12), rise('sun', 220, 2.6, .2)]
      return () => cleanups.forEach(cleanup => cleanup())
    })
    return () => media.revert()
  }, { scope: root, dependencies: [lite], revertOnUpdate: true })

  return <div ref={root} data-parallax className={className}>{children}</div>
}
