'use client'

import { useRef } from 'react'
import { Bus, MessageCircle, Moon, Sun, Utensils, Zap } from 'lucide-react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import { cssEnter, easeOutExpo } from './cssEnter'
import styles from './KivoraLanding.module.css'

const moments = [
  { time: '07:40', place: 'No ônibus', Icon: Bus, Mark: Sun, title: 'Uma revisão rápida', text: 'As palavras que estão pra vencer voltam uma de cada vez.' },
  { time: '12:30', place: 'No almoço', Icon: Utensils, Mark: Zap, title: 'Uma rodada de Blitz', text: 'Rodadas curtas valendo pontos no ranking da semana.' },
  { time: '21:00', place: 'Antes de dormir', Icon: Moon, Mark: MessageCircle, title: 'Uma conversa com o tutor', text: 'Conte como foi o seu dia, por voz ou por texto.' },
]

/** Three moments of an ordinary day. The cards deal themselves onto the table as the section arrives. */
export default function DayCards() {
  const root = useRef<HTMLOListElement>(null)
  const lite = useLandingLite()

  // The deal plays once on a clock as CSS transitions, so it stays on the compositor at the screen's own rate.
  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const row = root.current!
      const cards = Array.from(row.querySelectorAll<HTMLElement>('[data-day-card]'))
      const enters = cards.map((card, index) => cssEnter([card], {
        from: `translate3d(0, 90px, 0) rotate(${(index - 1) * 5}deg)`, opacity: 0, duration: 1.1, ease: easeOutExpo,
        delay: index * .12, trigger: row, start: 'top 82%',
      }))
      const lines = cssEnter(Array.from(row.querySelectorAll<HTMLElement>('[data-day-line]')), {
        from: 'scaleX(0)', origin: '0 50%', duration: 1.2, ease: 'cubic-bezier(.65, 0, .35, 1)', stagger: .12, delay: .2,
        trigger: row, start: 'top 82%',
      })
      return () => { enters.forEach(cleanup => cleanup()); lines() }
    })
    return () => media.revert()
  }, { scope: root, dependencies: [lite], revertOnUpdate: true })

  return (
    <ol ref={root} className={styles.dayRow}>
      {moments.map(({ time, place, Icon, Mark, title, text }) => (
        <li key={time} data-day-card className={styles.dayCard}>
          <p className={styles.dayTime}><span>{time}</span><Icon size={18} strokeWidth={1.6} aria-hidden="true" />{place}</p>
          <i data-day-line className={styles.dayLine} aria-hidden="true" />
          <Mark className={styles.dayMark} size={30} strokeWidth={1.4} aria-hidden="true" />
          <h3>{title}</h3>
          <p>{text}</p>
        </li>
      ))}
    </ol>
  )
}
