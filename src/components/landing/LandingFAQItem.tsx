'use client'

import type { RefObject } from 'react'
import { gsap, ScrollTrigger, SplitText, useGSAP } from '@/lib/gsap'
import { duration, ease } from '@/lib/motion-tokens'
import { Question, type FAQProps } from './LandingFAQ'
import { useLandingLite } from './useLandingLite'
import styles from './MindmarketLanding.module.css'

type AnimatedFAQProps = FAQProps & { initial: boolean[]; list: RefObject<HTMLDivElement | null> }

export default function AnimatedFAQ({ items, initial, list }: AnimatedFAQProps) {
  const lite = useLandingLite()
  useGSAP(() => {
    const container = list.current
    if (lite || !container) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const rows = Array.from(container.querySelectorAll('details'), details => {
        const trigger = details.querySelector('summary')!
        const answer = details.querySelector<HTMLElement>('[data-faq-answer]')!
        const text = answer.firstElementChild as HTMLElement
        let expanded = details.open
        let moving = false
        // An opening answer rises into view line by line from behind a mask, while the + spins into an x (CSS).
        let split: SplitText | null = null
        let rise: gsap.core.Tween | null = null
        const dropLines = () => { rise?.kill(); rise = null; split?.revert(); split = null }
        const riseLines = () => {
          dropLines()
          split = SplitText.create(text, { type: 'lines', mask: 'lines' })
          rise = gsap.from(split.lines, {
            yPercent: 105, duration: .75, ease: 'expo.out', stagger: .07, delay: .08, onComplete: dropLines,
          })
        }

        const settle = () => {
          details.open = expanded
          moving = false
          trigger.removeAttribute('aria-expanded')
          answer.removeAttribute('aria-hidden')
          answer.style.removeProperty('height')
          answer.style.removeProperty('opacity')
          answer.style.removeProperty('overflow')
        }
        // Opening or closing an answer changes the page's height, so every scroll-linked animation further down (the
        // closing scene, the footer name) would start and end at stale positions. Measure again once it has landed.
        const land = () => {
          settle()
          ScrollTrigger.refresh()
        }

        // Read the natural text height only at the start of a fresh gesture.
        const reveal = gsap.fromTo(answer, { height: 0 }, {
          height: () => text.getBoundingClientRect().height,
          duration: duration.faq, ease: ease.inOut, paused: true, immediateRender: false,
          onComplete: land, onReverseComplete: land,
        })
        const toggle = (event: MouseEvent) => {
          event.preventDefault()
          if (!moving) {
            expanded = details.open
            details.open = true
            answer.style.overflow = 'hidden'
            reveal.invalidate().progress(expanded ? 1 : 0, true)
          }
          moving = true
          expanded = !expanded
          trigger.setAttribute('aria-expanded', String(expanded))
          answer.setAttribute('aria-hidden', String(!expanded))
          if (expanded) riseLines()
          if (reveal.progress() === (expanded ? 1 : 0)) {
            reveal.pause()
            land()
          } else {
            reveal.reversed(!expanded).paused(false)
          }
        }
        trigger.addEventListener('click', toggle)
        return () => { trigger.removeEventListener('click', toggle); dropLines(); settle() }
      })
      return () => rows.forEach(cleanup => cleanup())
    })
    return () => media.revert()
  }, { scope: list, dependencies: [items, lite, list], revertOnUpdate: true })

  return items.map(([question, answer], i) => (
    <details key={question} className={styles.faqItem} open={initial[i]}>
      <summary><Question text={question} /></summary>
      <div data-faq-answer><p>{answer}</p></div>
    </details>
  ))
}
