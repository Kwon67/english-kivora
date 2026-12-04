'use client'

import { useRef } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import styles from './KivoraLanding.module.css'

/** Oversized statement that sinks behind the dark band as you scroll. */
export default function RisingStatement({ children }: { children: string }) {
  const wrap = useRef<HTMLDivElement>(null)
  const lite = useLandingLite()

  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo(wrap.current!.querySelector('p'), { yPercent: -18 }, {
        yPercent: 12,
        ease: 'none',
        scrollTrigger: { trigger: wrap.current, start: 'top bottom', end: 'bottom top', scrub: .6 },
      })
    })
    return () => media.revert()
  }, { scope: wrap, dependencies: [lite], revertOnUpdate: true })

  return <div ref={wrap} className={styles.statement} aria-hidden="true"><p>{children}</p></div>
}
