'use client'

import { useRef } from 'react'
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
      const select = gsap.utils.selector(root)
      const typed = select('[data-ask]')[0] as HTMLElement
      const proxy = { chars: 0 }
      gsap.timeline({ defaults: { ease: 'power3.out' }, scrollTrigger: { trigger: root.current, start: 'top 75%', once: true } })
        .fromTo(proxy, { chars: 0 }, { chars: ask.length, duration: 1.1, ease: 'none', onUpdate: () => { typed.textContent = ask.slice(0, Math.round(proxy.chars)) } })
        .from(select('[data-word-row]'), { y: 26, opacity: 0, duration: .7, stagger: .1 }, '+=.15')
        .from(select('[data-due]'), { scale: .6, opacity: 0, duration: .45, stagger: .1, ease: 'back.out(2.2)' }, '<.25')
        .from(select('[data-meter]'), { scaleX: 0, transformOrigin: '0 50%', duration: 1, ease: 'power2.inOut' }, '<.2')
      return () => { typed.textContent = ask }
    })
    return () => media.revert()
  }, { scope: root, dependencies: [lite], revertOnUpdate: true })

  return (
    <div ref={root} className={styles.memoryCard} aria-hidden="true">
      <p className={styles.memoryAsk}><Search size={20} strokeWidth={1.7} /><span><span data-ask>{ask}</span><i className={styles.caret} /></span></p>
      <ul className={styles.memoryList}>
        {words.map(word => (
          <li key={word.en} data-word-row>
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
