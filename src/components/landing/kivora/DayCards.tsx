'use client'

import { useRef } from 'react'
import { Bus, MessageCircle, Moon, Sun, Utensils, Zap } from 'lucide-react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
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

  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const cards = gsap.utils.toArray<HTMLElement>('[data-day-card]', root.current)
      gsap.from(cards, {
        y: 90, rotate: (index: number) => (index - 1) * 5, opacity: 0, duration: 1.1, stagger: .12, ease: 'expo.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: root.current, start: 'top 82%', once: true },
      })
      gsap.from(gsap.utils.toArray('[data-day-line]', root.current), {
        scaleX: 0, transformOrigin: '0 50%', duration: 1.2, ease: 'power3.inOut', stagger: .12,
        scrollTrigger: { trigger: root.current, start: 'top 70%', once: true },
      })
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
