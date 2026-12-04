'use client'

import { useRef } from 'react'
import type React from 'react'
import { Search } from 'lucide-react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import styles from './KivoraLanding.module.css'

const ask = 'O que eu preciso revisar hoje?'
const words = [
  { en: 'seat', pt: 'assento, lugar', due: 'Hoje', tone: 'now' },
  { en: 'check', pt: 'a conta', due: 'Amanhã', tone: 'soon' },
  { en: 'on my way', pt: 'a caminho', due: 'Em 3 dias', tone: 'later' },
  { en: 'nearest', pt: 'mais próximo', due: 'Em 1 semana', tone: 'later' },
]

/** A review queue that answers a typed question: the question types itself, then the words line up by when they come back. */
export default function MemoryCard() {
  const root = useRef<HTMLDivElement>(null)
  const lite = useLandingLite()

  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const card = root.current
      if (!card) return
      const typed = card.querySelector<HTMLElement>('[data-ask]')
      if (!typed) return
      // Already on screen (a reload that kept the scroll): leave it typed out rather than blank it and play it again.
      if (card.getBoundingClientRect().top <= window.innerHeight * .8) return
      // The rows, chips and meter enter on CSS transitions (compositor-driven, smooth on iOS while the page scrolls);
      // JS only types the question and flips one attribute.
      card.dataset.armed = 'true'
      typed.textContent = ''
      const proxy = { chars: 0 }
      let shown = 0
      gsap.to(proxy, {
        chars: ask.length, duration: .8, ease: 'none',
        scrollTrigger: { trigger: card, start: 'top 80%', once: true },
        onUpdate: () => {
          const next = Math.round(proxy.chars)
          if (next !== shown) { shown = next; typed.textContent = ask.slice(0, next) }
        },
        onComplete: () => { card.dataset.in = 'true' },
      })
      return () => {
        typed.textContent = ask
        delete card.dataset.armed
        delete card.dataset.in
      }
    })
    return () => media.revert()
  }, { scope: root, dependencies: [lite], revertOnUpdate: true })

  return (
    <div ref={root} className={styles.memoryCard} aria-hidden="true">
      <p className={styles.memoryAsk}><Search size={20} strokeWidth={1.7} /><span><span data-ask>{ask}</span><i className={styles.caret} /></span></p>
      <ul className={styles.memoryList}>
        {words.map((word, index) => (
          <li key={word.en} data-word-row style={{ '--i': index } as React.CSSProperties}>
            <strong lang="en">{word.en}</strong>
            <span>{word.pt}</span>
            <em data-due data-tone={word.tone}>{word.due}</em>
          </li>
        ))}
      </ul>
      <div className={styles.memoryFoot}>
        <span>4 de 12 palavras para hoje</span>
        <span className={styles.memoryMeter}><i data-meter /></span>
      </div>
    </div>
  )
}
