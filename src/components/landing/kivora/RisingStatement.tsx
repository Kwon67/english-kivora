'use client'

import { useRef } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import { cssEnter, easeOutCubic, easeOutExpo } from './cssEnter'
import styles from './KivoraLanding.module.css'

/** Oversized statement that lights up word by word, then sinks behind the dark band as you scroll. */
export default function RisingStatement({ children }: { children: string }) {
  const wrap = useRef<HTMLDivElement>(null)
  const lite = useLandingLite()
  const words = children.split(' ')

  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
      // Scroll-scrubbed motion runs here only on mouse screens. Touch screens get the same motion from CSS
      // scroll-driven animation (KivoraLanding.module.css), which keeps up with a 120 Hz scroll; a JS scrub runs at 60 Hz on iPhone Safari.
      const line = wrap.current!.querySelector('p')
      const spans = wrap.current!.querySelectorAll('[data-word]')
      gsap.fromTo(line, { yPercent: -14 }, {
        yPercent: 0,
        ease: 'none',
        scrollTrigger: { trigger: wrap.current, start: 'top bottom', end: 'bottom top', scrub: .6 },
      })
      gsap.fromTo(spans, { opacity: .14 }, {
        opacity: 1,
        ease: 'none',
        stagger: .3,
        scrollTrigger: { trigger: wrap.current, start: 'top 92%', end: 'center 45%', scrub: .5 },
      })
    })
    // Touch screens: the line rises and lights up word by word once, on a clock (CSS transitions, 120 Hz on iPhone).
    media.add('(prefers-reduced-motion: no-preference) and (hover: none)', () => {
      const line = wrap.current!.querySelector('p')!
      const words = Array.from(wrap.current!.querySelectorAll<HTMLElement>('[data-word]'))
      const cleanups = [
        cssEnter([line], { from: 'translate3d(0, 18%, 0)', duration: 1.6, ease: easeOutExpo, trigger: wrap.current!, start: 'top 85%' }),
        cssEnter(words, { from: 'translate3d(0, .18em, 0)', opacity: .14, duration: 1.1, ease: easeOutCubic, stagger: .11, delay: .15, trigger: wrap.current!, start: 'top 85%' }),
      ]
      return () => cleanups.forEach(cleanup => cleanup())
    })
    return () => media.revert()
  }, { scope: wrap, dependencies: [lite], revertOnUpdate: true })

  return (
    <div ref={wrap} className={styles.statement} aria-hidden="true">
      <p>{words.map((word, index) => <span key={index}><span data-word>{word}</span>{index < words.length - 1 && ' '}</span>)}</p>
    </div>
  )
}
