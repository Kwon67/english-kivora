'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import styles from './KivoraLanding.module.css'

const words = [
  { en: 'nearest', pt: 'mais próximo' },
  { en: 'on my way', pt: 'a caminho' },
  { en: 'the check', pt: 'a conta' },
  { en: 'take a seat', pt: 'sente-se' },
  { en: 'catch up', pt: 'colocar o papo em dia' },
]

// Illustrative intervals for a card that is already being learned; the real ones come from each person's history.
const grades = [
  { label: 'De novo', when: 'Volta hoje', position: 0 },
  { label: 'Difícil', when: 'Volta em 2 dias', position: .3 },
  { label: 'Lembrei', when: 'Volta em 5 dias', position: .68 },
  { label: 'Fácil', when: 'Volta em 1 semana', position: 1 },
]
const demo = [2, 3, 1, 2, 0, 3]

type Leaving = { id: number, word: number, grade: number }

type Deck = { top: number, grade: number, id: number, leaving: Leaving[] }

function rated(deck: Deck, grade: number): Deck {
  const id = deck.id + 1
  return { top: (deck.top + 1) % words.length, grade, id, leaving: [...deck.leaving.slice(-2), { id, word: deck.top, grade }] }
}

export default function ReviewDeck() {
  const root = useRef<HTMLDivElement>(null)
  const [deck, setDeck] = useState<Deck>({ top: 0, grade: 2, id: 0, leaving: [] })
  const quietUntil = useRef(0)
  const { top, grade, id, leaving } = deck

  // While on screen and left alone, the deck demonstrates itself; a tap pauses the demo for a while.
  useEffect(() => {
    const element = root.current
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let timer: number | undefined
    let step = 0
    const observer = new IntersectionObserver(([entry]) => {
      window.clearInterval(timer)
      if (!entry.isIntersecting) return
      timer = window.setInterval(() => {
        if (Date.now() < quietUntil.current || document.hidden) return
        step = (step + 1) % demo.length
        setDeck(current => rated(current, demo[step]))
      }, 2600)
    }, { threshold: .55 })
    observer.observe(element)
    return () => { observer.disconnect(); window.clearInterval(timer) }
  }, [])

  return (
    <div ref={root} className={styles.visualReview} style={{ '--pos': grades[grade].position } as CSSProperties}>
      <div className={styles.deck} aria-live="polite">
        {/* Stable DOM order (moving nodes would cancel their transitions); depth decides the stacking. */}
        {words.map((word, index) => {
          const depth = (index - top + words.length) % words.length
          return (
            <div key={word.en} data-depth={depth} className={styles.deckCard} aria-hidden={depth > 0 || undefined}>
              <small>Flashcard</small>
              <strong lang="en">{word.en}</strong>
              <span>{word.pt}</span>
            </div>
          )
        })}
        {leaving.map(card => (
          <div key={`leaving-${card.id}`} data-leaving={card.grade} className={styles.deckCard} aria-hidden="true"
            onAnimationEnd={() => setDeck(current => ({ ...current, leaving: current.leaving.filter(item => item.id !== card.id) }))}>
            <small>Flashcard</small>
            <strong lang="en">{words[card.word].en}</strong>
            <span>{words[card.word].pt}</span>
          </div>
        ))}
      </div>

      <div className={styles.timeline} aria-hidden="true">
        <span className={styles.timelineFill} />
        <span className={styles.timelineMarker}><i key={id}>{grades[grade].when}</i></span>
        <span className={styles.timelineTicks}><b>hoje</b><b>1 semana</b></span>
      </div>
      <p className={styles.visuallyHidden} aria-live="polite">{grades[grade].when}</p>

      <div className={styles.reviewGrades} role="group" aria-label="Quanto você lembrou?">
        {grades.map((item, index) => (
          <button key={item.label} type="button" data-grade-chip aria-pressed={grade === index}
            onClick={() => { quietUntil.current = Date.now() + 7000; setDeck(current => rated(current, index)) }}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  )
}
