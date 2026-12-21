'use client'

import { useRef, useState } from 'react'
import CharacterFigure from '@/features/profile/components/CharacterFigure'
import { KIVORA_CHARACTERS, type KivoraCharacterId } from '@/features/profile/characters/characters'

/** The welcome line-up. `x` is where each one's speech bubble points, in % of the stage. */
const LINE_UP: { id: KivoraCharacterId; hello: string; x: number }[] = [
  { id: 'raposa', hello: 'Hey!', x: 12 },
  { id: 'panda', hello: 'Hello!', x: 28 },
  { id: 'capivara', hello: 'Hi there!', x: 50 },
  { id: 'tucano', hello: 'Good morning!', x: 71 },
  { id: 'gato', hello: 'Welcome!', x: 85 },
]

/**
 * Five of Kivora's characters lean over the edge of the page. They rise with a CSS animation, so the first
 * paint already has them moving and hydration changes nothing. Tapping one makes it jump and greet in English.
 */
export default function CastStage() {
  const [speaker, setSpeaker] = useState(2)
  const stage = useRef<HTMLDivElement>(null)
  const line = LINE_UP[speaker]

  function greet(index: number) {
    setSpeaker(index)
    const figure = stage.current?.querySelectorAll('.kv-figure')[index]
    if (!figure || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    figure.animate(
      // It stretches from the edge instead of leaving it, so the cut of the drawing never shows.
      [
        { transform: 'scale(1, 1)' },
        { transform: 'scale(1.06, .92)', offset: 0.18 },
        { transform: 'scale(.96, 1.12)', offset: 0.46 },
        { transform: 'scale(1.03, .97)', offset: 0.74 },
        { transform: 'scale(1, 1)' },
      ],
      { duration: 620, easing: 'cubic-bezier(.33, 0, .3, 1)' },
    )
  }

  return (
    <div className="kv-stage" ref={stage} data-testid="onboarding-cast">
      <p className="kv-stage-says" lang="en" aria-live="polite" style={{ left: `${line.x}%` }}>
        <span key={line.id}>{line.hello}</span>
      </p>
      <div className="kv-stage-cast">
        {LINE_UP.map((member, index) => {
          const character = KIVORA_CHARACTERS.find((item) => item.id === member.id)
          return (
            <button
              key={member.id}
              type="button"
              className="kv-stage-member"
              data-speaking={index === speaker ? '' : undefined}
              aria-label={`Dizer oi para ${character?.name}, ${character?.animal}`}
              onClick={() => greet(index)}
            >
              <CharacterFigure character={member.id} />
            </button>
          )
        })}
      </div>
    </div>
  )
}
