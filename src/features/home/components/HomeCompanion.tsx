'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { bringToLife, type Life } from '@/features/profile/characters/bringToLife'
import { isKivoraCharacterId } from '@/features/profile/characters/characters'
import type { Phrase } from '@/features/home/lib/homeCast'

/**
 * The learner's character at the top of the home. It comes up, looks around, follows the finger with its eyes and, when
 * tapped, does its own act and says the next line in English. With nobody around it settles down and stays still.
 */
export default function HomeCompanion({ name, phrases, children }: { name: string; phrases: Phrase[]; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const life = useRef<Life | null>(null)
  const taps = useRef(0)
  const says = useRef<HTMLSpanElement>(null)
  const [index, setIndex] = useState(0)
  const phrase = phrases[index % phrases.length]

  useEffect(() => {
    const svg = root.current?.querySelector<SVGSVGElement>('svg[data-figure]')
    const character = svg?.dataset.figure
    if (!svg || !isKivoraCharacterId(character)) return
    // Already on screen because the script came late (home.css): it wakes up where it is instead of leaving and coming back.
    const shown = getComputedStyle(svg).opacity === '1'
    life.current = bringToLife(svg, character, { idle: true, ...(shown ? {} : { entrance: 'arrive', entranceDelay: 0.35 }) })
    return () => { life.current?.destroy(); life.current = null }
  }, [])

  function greet() {
    // Its own act and a hop take turns, so tapping again always brings something else.
    life.current?.play(taps.current % 2 === 0 ? 'signature' : 'greet')
    taps.current += 1
    setIndex((value) => value + 1)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    says.current?.animate(
      [{ transform: 'scale(.7)', opacity: 0 }, { transform: 'scale(1.05)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)', opacity: 1 }],
      { duration: 340, easing: 'cubic-bezier(.34, 1.3, .64, 1)' },
    )
  }

  return (
    <div ref={root} className="kh-mate">
      <button type="button" className="kh-mate-button" onClick={greet} aria-label={`Pedir outra frase para ${name}`}>{children}</button>
      <p className="kh-mate-says" aria-live="polite"><span ref={says}><strong lang="en">{phrase.en}</strong><small>{phrase.pt}</small></span></p>
    </div>
  )
}
