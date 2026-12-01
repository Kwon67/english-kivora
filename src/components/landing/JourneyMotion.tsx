'use client'

import dynamic from 'next/dynamic'
import { createContext, useContext, useRef, useState, ViewTransition, type ReactNode } from 'react'
import type Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { gsap, useGSAP } from '@/lib/gsap'
import styles from './MindmarketLanding.module.css'
import { useLandingLite } from './useLandingLite'
import { setupHeroMotion } from './HeroMotion'
import { setupSectionMotion } from './JourneySectionMotion'

const LandingLenis = dynamic(() => import('./LandingLenis'), { ssr: false })
const ScrollContext = createContext<{ current: Lenis | null }>({ current: null })
export const useLandingScroll = () => useContext(ScrollContext)

export function scrollToAnchor(lenis: Lenis, hash: string) {
  const target = document.getElementById(hash.slice(1))
  if (!target) return false
  if (location.hash !== hash) history.pushState(null, '', hash)
  if (!target.hasAttribute('tabindex') && target.tabIndex < 0) {
    target.tabIndex = -1
    target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true })
  }
  target.focus({ preventScroll: true })
  lenis.scrollTo(target)
  return true
}

export default function JourneyMotion({ children, fontClasses }: { children: ReactNode; fontClasses: string }) {
  const root = useRef<HTMLDivElement>(null)
  const engine = useRef<Lenis | null>(null)
  const [smooth, setSmooth] = useState(false)
  const lite = useLandingLite()

  useGSAP(() => {
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => setupHeroMotion(root.current!))
    return () => media.revert()
  }, { scope: root })

  useGSAP(() => {
    const html = document.documentElement
    html.classList.add('kivora-landing-scroll')
    html.classList.toggle('kivora-landing-lite', lite)
    const media = gsap.matchMedia()
    if (!lite) {
      media.add('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
        setSmooth(true)
        return () => setSmooth(false)
      })
      media.add('(prefers-reduced-motion: no-preference)', () => setupSectionMotion(root.current!))
    }
    return () => {
      media.revert()
      html.classList.remove('kivora-landing-scroll', 'kivora-landing-lite')
    }
  }, { scope: root, dependencies: [lite], revertOnUpdate: true })

  return <ScrollContext.Provider value={engine}>
    {smooth && !lite && <LandingLenis engineRef={engine} />}
    <ViewTransition name="landing" default="none" exit={lite ? 'none' : { 'kivora-auth': 'kivora-auth-exit', default: 'none' }}>
      <div ref={root} className={`${styles.page} ${fontClasses}`} onClickCapture={event => {
        if (!engine.current || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
        const anchor = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href^="#"]')
        if (anchor && !anchor.closest('dialog') && !anchor.target && !anchor.hasAttribute('download') && scrollToAnchor(engine.current, anchor.hash)) event.preventDefault()
      }}>
        {children}
      </div>
    </ViewTransition>
  </ScrollContext.Provider>
}
