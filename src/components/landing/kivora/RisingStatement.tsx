'use client'

import { useRef } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import styles from './KivoraLanding.module.css'

/** Oversized statement that lights up word by word, then sinks behind the dark band as you scroll. */
export default function RisingStatement({ children }: { children: string }) {
  const wrap = useRef<HTMLDivElement>(null)
  const lite = useLandingLite()
  const words = children.split(' ')

  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const line = wrap.current!.querySelector('p')
      const spans = wrap.current!.querySelectorAll('[data-word]')
      gsap.fromTo(line, { yPercent: -18 }, {
        yPercent: 12,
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
      <p>{words.map((word, index) => <span key={index}><span data-word>{word}</span>{index < words.length - 1 && ' '}</span>)}</p>
    </div>
  )
}
