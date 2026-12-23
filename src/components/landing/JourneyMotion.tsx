'use client'

import { createContext, useContext, useRef, ViewTransition, type ReactNode } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import RootState from '@/components/layout/RootState'
import styles from './MindmarketLanding.module.css'
import { setupHeroMotion } from './HeroMotion'
import { setupSectionMotion } from './JourneySectionMotion'

const ScrollContext = createContext<(hash: string) => boolean>(() => false)
export const useLandingScroll = () => useContext(ScrollContext)

function goToAnchor(target: HTMLElement, hash: string) {
  if (location.hash !== hash) history.pushState(null, '', hash)
  if (!target.hasAttribute('tabindex') && target.tabIndex < 0) {
    target.tabIndex = -1
    target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true })
  }
  target.focus({ preventScroll: true })
  target.scrollIntoView({ behavior: 'instant' })
}

/** `sectionMotion={false}` leaves the hero and section entrances to the page itself, so two animation systems never move the same block. */
export default function JourneyMotion({ children, fontClasses, sectionMotion = true }: { children: ReactNode; fontClasses: string; sectionMotion?: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const veil = useRef<HTMLDivElement>(null)
  const anchorTransition = useRef<gsap.core.Timeline | null>(null)

  useGSAP(() => {
    if (!sectionMotion) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => setupHeroMotion(root.current!))
    return () => media.revert()
  }, { scope: root, dependencies: [sectionMotion] })

  useGSAP(() => {
    const html = document.documentElement
    html.classList.add('kivora-landing-scroll')
    const media = gsap.matchMedia()
    if (sectionMotion) {
      media.add('(prefers-reduced-motion: no-preference)', () => setupSectionMotion(root.current!))
    }
    return () => {
      media.revert()
      html.classList.remove('kivora-landing-scroll')
    }
  }, { scope: root, dependencies: [sectionMotion], revertOnUpdate: true })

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
    const navigate = () => goToAnchor(target, hash)
    if (!curtain || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      navigate()
    } else {
      anchorTransition.current = gsap.timeline({ onComplete: () => { anchorTransition.current = null } })
        .to(curtain, { opacity: 1, duration: .12, ease: 'power2.inOut' })
        .call(navigate)
        .to(curtain, { opacity: 0, duration: .18, ease: 'power2.out' })
    }
    return true
  })

  return <ScrollContext.Provider value={navigateToAnchor}>
    <ViewTransition name="landing" default="none" exit={{ 'kivora-auth': 'kivora-auth-exit', default: 'none' }}>
      <div ref={root} className={`${styles.page} ${fontClasses}`} onClickCapture={event => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
        const anchor = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href^="#"]')
        if (anchor && !anchor.closest('dialog') && !anchor.target && !anchor.hasAttribute('download') && navigateToAnchor(anchor.hash)) event.preventDefault()
      }}>
        <RootState name="landing" />
        {children}
        <div ref={veil} data-section-veil className={styles.sectionVeil} aria-hidden="true" />
      </div>
    </ViewTransition>
  </ScrollContext.Provider>
}
