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

/** A review queue that answers a typed question: the question types itself, the words line up, and then the word
 *  you are about to forget jumps the queue to the top, where today's reviews start. */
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
      // The urgent word starts third in line, so the queue can be seen sorting it to the top.
      const list = card.querySelector<HTMLElement>('ul')!
      const rows = () => Array.from(list.children) as HTMLElement[]
      const urgent = list.firstElementChild as HTMLElement
      list.insertBefore(urgent, list.children[3] ?? null)
      rows().forEach((row, index) => row.style.setProperty('--i', String(index)))
      let timer = 0
      let jump: Animation[] = []
      // The queue sorts on browser-run animations (a hand-made flip), so it keeps 120 Hz on iPhone while the page scrolls.
      const sort = () => {
        const before = new Map(rows().map(row => [row, row.getBoundingClientRect().top]))
        rows().forEach(row => { row.style.transition = 'none' })
        list.insertBefore(urgent, list.firstElementChild)
        urgent.dataset.jump = ''
        jump = rows().flatMap(row => {
          const dy = (before.get(row) ?? 0) - row.getBoundingClientRect().top
          if (Math.abs(dy) < .5) return []
          return [row.animate(
            [{ transform: `translate3d(0, ${dy}px, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
            { duration: 950, easing: 'cubic-bezier(.87, 0, .13, 1)' },
          )]
        })
        // The jumping word swells and tilts, then settles with a small spring (scale and rotate compose with the move).
        jump.push(urgent.animate([
          { scale: '1', rotate: '0deg' },
          { scale: '1.05', rotate: '-1.5deg', offset: .32, easing: 'cubic-bezier(.3, 0, .2, 1)' },
          { scale: '.99', rotate: '.6deg', offset: .62, easing: 'cubic-bezier(.4, 0, .3, 1)' },
          { scale: '1.004', rotate: '-.2deg', offset: .82 },
          { scale: '1', rotate: '0deg' },
        ], { duration: 1300, easing: 'ease-out' }))
        Promise.all(jump.map(move => move.finished)).then(() => {
          rows().forEach(row => { row.style.transition = '' })
          timer = window.setTimeout(() => { delete urgent.dataset.jump }, 600)
        }, () => {})
      }
      const proxy = { chars: 0 }
      let shown = 0
      gsap.to(proxy, {
        chars: ask.length, duration: .8, ease: 'none',
        scrollTrigger: { trigger: card, start: 'top 80%', once: true },
        onUpdate: () => {
          const next = Math.round(proxy.chars)
          if (next !== shown) { shown = next; typed.textContent = ask.slice(0, next) }
        },
        onComplete: () => {
          card.dataset.in = 'true'
          // The rows have settled (their entrance is a CSS transition of about a second), then the queue sorts itself.
          timer = window.setTimeout(sort, 1250)
        },
      })
      return () => {
        window.clearTimeout(timer)
        jump.forEach(move => move.cancel())
        typed.textContent = ask
        list.insertBefore(urgent, list.firstElementChild)
        delete urgent.dataset.jump
        words.forEach((_, index) => {
          const row = rows()[index]
          row.style.removeProperty('transition')
          row.style.setProperty('--i', String(index))
        })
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
