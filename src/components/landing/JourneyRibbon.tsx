'use client'

import { useRef } from 'react'
import { isLandingLite, useLandingLite } from './useLandingLite'
import { gsap, useGSAP } from '@/lib/gsap'
import styles from './MindmarketLanding.module.css'

export default function JourneyRibbon() {
  const path = useRef<SVGPathElement>(null)
  const lite = useLandingLite()

  useGSAP(() => {
    const line = path.current
    if (!line) return
    if (isLandingLite()) {
      gsap.set(line, { visibility: 'visible' })
      return
    }

    const media = gsap.matchMedia()
    media.add({ animate: '(prefers-reduced-motion: no-preference)', static: '(prefers-reduced-motion: reduce)' }, ({ conditions }) => {
      if (conditions?.animate) {
        gsap.fromTo(line, { drawSVG: '0% 3%' }, {
          drawSVG: '0% 100%', ease: 'none',
          scrollTrigger: { trigger: line.ownerSVGElement, start: 'top 95%', end: 'bottom 50%', scrub: .35 },
        })
      }
      gsap.set(line, { visibility: 'visible' })
    })
    return () => media.revert()
  }, { scope: path, dependencies: [lite], revertOnUpdate: true })
  return <svg aria-hidden="true" focusable="false" className={styles.ribbon} viewBox="0 0 220 52">
    <path ref={path} data-ribbon-path visibility="hidden" fill="none" stroke="var(--color-sky)" strokeWidth="6" strokeLinecap="round"
      d="M8 38C48 38 55 9 95 9s54 41 96 24l33-15" />
  </svg>
}
