'use client'

import { useRef } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import styles from './KivoraLanding.module.css'

type Phrase = { en: string; pt: string; tag: string; tone: 'lime' | 'sand' | 'sky' | 'ink' | 'paper' }

const rows: Phrase[][] = [
  [
    { en: 'Can I get the check, please?', pt: 'Pode trazer a conta, por favor?', tag: 'Restaurante', tone: 'lime' },
    { en: 'Is this seat taken?', pt: 'Esse lugar está ocupado?', tag: 'Transporte', tone: 'paper' },
    { en: 'Could you say that again?', pt: 'Pode repetir, por favor?', tag: 'Conversa', tone: 'sky' },
    { en: 'I’m running a bit late.', pt: 'Estou um pouco atrasado.', tag: 'Trabalho', tone: 'ink' },
    { en: 'Where’s the nearest station?', pt: 'Onde fica a estação mais próxima?', tag: 'Viagem', tone: 'sand' },
    { en: 'Nice to meet you!', pt: 'Prazer em conhecer você!', tag: 'Apresentação', tone: 'paper' },
  ],
  [
    { en: 'Let’s catch up next week.', pt: 'Vamos conversar semana que vem.', tag: 'Amigos', tone: 'sand' },
    { en: 'How much is this?', pt: 'Quanto custa isso?', tag: 'Compras', tone: 'lime' },
    { en: 'I’d like to check in.', pt: 'Quero fazer o check-in.', tag: 'Hotel', tone: 'paper' },
    { en: 'Can you help me with this?', pt: 'Você pode me ajudar com isso?', tag: 'Dia a dia', tone: 'ink' },
    { en: 'What do you recommend?', pt: 'O que você recomenda?', tag: 'Restaurante', tone: 'sky' },
    { en: 'See you around!', pt: 'A gente se vê!', tag: 'Despedida', tone: 'paper' },
  ],
]

/**
 * Two rows of phrase cards that slide in opposite directions: with the scroll on mouse screens (GSAP below),
 * and as an endless CSS loop on touch screens, which the compositor plays at the screen's rate.
 */
export default function PhraseRows() {
  const root = useRef<HTMLDivElement>(null)
  const lite = useLandingLite()

  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
      // Scroll-scrubbed motion runs here only on mouse screens. Touch screens get the same motion from CSS
      // scroll-driven animation (KivoraLanding.module.css), which keeps up with a 120 Hz scroll; a JS scrub runs at 60 Hz on iPhone Safari.
      const [first, second] = gsap.utils.toArray<HTMLElement>('[data-phrase-row]', root.current)
      // The rows lean into fast scrolls and settle back when the page stops.
      const lean = gsap.quickTo([first, second], 'skewX', { duration: .6, ease: 'power3.out' })
      gsap.timeline({
        scrollTrigger: {
          trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: .8,
          onUpdate: self => lean(gsap.utils.clamp(-7, 7, self.getVelocity() / -260)),
          onLeave: () => lean(0), onLeaveBack: () => lean(0),
        },
      })
        .fromTo(first, { xPercent: 4 }, { xPercent: -22, ease: 'none', force3D: true }, 0)
        .fromTo(second, { xPercent: -24 }, { xPercent: 2, ease: 'none', force3D: true }, 0)
    })
    return () => media.revert()
  }, { scope: root, dependencies: [lite], revertOnUpdate: true })

  return (
    <div ref={root} className={styles.phrases}>
      {rows.map((row, index) => (
        <ul key={index} data-phrase-row className={styles.phraseRow}>
          {/* The second pass is a copy for the endless loop on touch screens; CSS hides it everywhere else. */}
          {[false, true].flatMap(copy => row.map(phrase => (
            <li key={`${copy ? 'copy-' : ''}${phrase.en}`} data-tone={phrase.tone} data-copy={copy || undefined} aria-hidden={copy || undefined} className={styles.phraseCard}>
              <span className={styles.phraseTag}>{phrase.tag}</span>
              <strong lang="en">{phrase.en}</strong>
              <span>{phrase.pt}</span>
            </li>
          )))}
        </ul>
      ))}
    </div>
  )
}
