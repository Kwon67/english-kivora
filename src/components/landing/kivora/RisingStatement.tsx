'use client'

import { useRef, type CSSProperties } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import styles from './KivoraLanding.module.css'

/**
 * Where each word lights up on touch screens, as a slice of the statement's scroll (CSS scroll-driven animation).
 * Matches the desktop scrub: each word takes one step and the next starts .3 of a step later.
 */
function wordRange(index: number, count: number) {
  const total = 1 + .3 * (count - 1)
  const at = (step: number) => `${(6 + 46 * step / total).toFixed(2)}%`
  return { '--from': at(.3 * index), '--to': at(.3 * index + 1) } as CSSProperties
}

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
    return () => media.revert()
  }, { scope: wrap, dependencies: [lite], revertOnUpdate: true })

  return (
    <div ref={wrap} className={styles.statement} aria-hidden="true">
      <p>{words.map((word, index) => <span key={index}><span data-word style={wordRange(index, words.length)}>{word}</span>{index < words.length - 1 && ' '}</span>)}</p>
    </div>
  )
}
