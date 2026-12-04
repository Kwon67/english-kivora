'use client'

import { useRef, type ReactNode } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'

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
    return () => media.revert()
  }, { scope: root, dependencies: [lite], revertOnUpdate: true })

  return <div ref={root} data-parallax className={className}>{children}</div>
}
