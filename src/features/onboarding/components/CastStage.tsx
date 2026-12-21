'use client'

import { useEffect, useRef, useState } from 'react'
import CharacterFigure from '@/features/profile/components/CharacterFigure'
import { bringToLife, type Life } from '@/features/profile/characters/bringToLife'
import { KIVORA_CHARACTERS, type KivoraCharacterId } from '@/features/profile/characters/characters'

/** The welcome line-up. `x` is where each one's speech bubble points, in % of the stage. */
const LINE_UP: { id: KivoraCharacterId; hello: string; x: number }[] = [
  { id: 'raposa', hello: 'Hey!', x: 11 },
  { id: 'panda', hello: 'Hello!', x: 26.5 },
  { id: 'capivara', hello: 'Hi there!', x: 48.5 },
  { id: 'gato', hello: 'Welcome!', x: 68.5 },
  { id: 'tucano', hello: 'Good morning!', x: 78 },
]
/** From the middle outwards, the order they rise in. */
const ACT_ORDER = [2, 1, 3, 0, 4]

/**
 * Five of Kivora's characters lean over the edge of the page. They rise with a CSS animation, so the first
 * paint already has them moving and hydration changes nothing. Then each one does its own act, in turn. Their
 * eyes follow the pointer; tapping one makes it jump, act and greet in English.
 */
export default function CastStage() {
  const [speaker, setSpeaker] = useState(2)
  const stage = useRef<HTMLDivElement>(null)
  const lives = useRef<Life[]>([])
  const taps = useRef(0)
  const line = LINE_UP[speaker]

  useEffect(() => {
    const figures = stage.current?.querySelectorAll<SVGSVGElement>('svg[data-figure]') ?? []
    lives.current = [...figures].map((svg, index) => bringToLife(svg, LINE_UP[index].id, {
      watch: true, entrance: 'signature', entranceDelay: 1.2 + ACT_ORDER.indexOf(index) * 0.75,
    }))
    return () => { lives.current.forEach((life) => life.destroy()); lives.current = [] }
  }, [])

  function greet(index: number) {
    lives.current[index]?.play(index === speaker && taps.current % 2 === 0 ? 'signature' : 'greet')
    taps.current += 1
    setSpeaker(index)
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
