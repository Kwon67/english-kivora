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
const ScrollContext = createContext<{
  engine: { current: Lenis | null }
  navigateToAnchor: (hash: string) => boolean
}>({ engine: { current: null }, navigateToAnchor: () => false })
export const useLandingScroll = () => useContext(ScrollContext)

function goToAnchor(target: HTMLElement, hash: string, lenis: Lenis | null) {
  if (location.hash !== hash) history.pushState(null, '', hash)
  if (!target.hasAttribute('tabindex') && target.tabIndex < 0) {
    target.tabIndex = -1
    target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true })
  }
  target.focus({ preventScroll: true })
  if (lenis) lenis.scrollTo(target, { immediate: true })
  else target.scrollIntoView({ behavior: 'instant' })
}

export default function JourneyMotion({ children, fontClasses }: { children: ReactNode; fontClasses: string }) {
  const root = useRef<HTMLDivElement>(null)
  const veil = useRef<HTMLDivElement>(null)
  const anchorTransition = useRef<gsap.core.Timeline | null>(null)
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

  const { contextSafe } = useGSAP(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const finish = () => { if (preference.matches) anchorTransition.current?.progress(1) }
    preference.addEventListener('change', finish)
    return () => preference.removeEventListener('change', finish)
  }, { scope: root })

  const navigateToAnchor = contextSafe((hash: string) => {
    const target = document.getElementById(hash.slice(1))
    if (!target) return false
    if (anchorTransition.current?.isActive()) anchorTransition.current.progress(1)
    const curtain = veil.current
    const navigate = () => goToAnchor(target, hash, engine.current)
    if (lite || !curtain || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      navigate()
    } else {
      anchorTransition.current = gsap.timeline({ onComplete: () => { anchorTransition.current = null } })
        .to(curtain, { opacity: 1, duration: .12, ease: 'power2.inOut' })
        .call(navigate)
        .to(curtain, { opacity: 0, duration: .18, ease: 'power2.out' })
    }
    return true
  })

  return <ScrollContext.Provider value={{ engine, navigateToAnchor }}>
    {smooth && !lite && <LandingLenis engineRef={engine} />}
    <ViewTransition name="landing" default="none" exit={lite ? 'none' : { 'kivora-auth': 'kivora-auth-exit', default: 'none' }}>
      <div ref={root} className={`${styles.page} ${fontClasses}`} onClickCapture={event => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
        const anchor = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href^="#"]')
        if (anchor && !anchor.closest('dialog') && !anchor.target && !anchor.hasAttribute('download') && navigateToAnchor(anchor.hash)) event.preventDefault()
      }}>
        {children}
        <div ref={veil} data-section-veil className={styles.sectionVeil} aria-hidden="true" />
      </div>
    </ViewTransition>
  </ScrollContext.Provider>
}
