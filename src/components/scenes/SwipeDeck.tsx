'use client'

import './deck.css'
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { RotateCw, Shuffle } from 'lucide-react'

export type DeckCard = { id: string; front: ReactNode; back?: ReactNode }

type Props = {
  cards: DeckCard[]
  /** What the deck holds, for screen readers: "Coleções sugeridas". */
  label: string
  nextLabel?: string
  turnLabel?: string
}

const SHOWN = 4
const SHUFFLE_MS = 210

/**
 * A small deck in the hand. The top card slides aside and tucks in behind the others, by button or by swiping; when a card
 * has a back, a tap turns it over. The depth of each card is a CSS transition on transform, so the browser runs it and a
 * quick second tap simply retargets it. Every card shares one grid cell, so the deck never changes height.
 */
export default function SwipeDeck({ cards, label, nextLabel = 'Ver outra', turnLabel = 'Ver tradução' }: Props) {
  const [top, setTop] = useState(0)
  const [aside, setAside] = useState<-1 | 0 | 1>(0)
  const [turned, setTurned] = useState(false)
  const drag = useRef<{ id: number; x: number; y: number; at: number; moved: boolean } | null>(null)
  const dragged = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const total = cards.length
  const shown = Math.min(SHOWN, total)
  const current = cards[top % total]
  if (!current) return null

  function next(direction: -1 | 1 = 1) {
    if (total < 2 || aside) return
    const done = () => { setAside(0); setTurned(false); setTop((value) => (value + 1) % total) }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); return }
    setAside(direction)
    timer.current = setTimeout(done, SHUFFLE_MS)
  }

  function down(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || aside) return
    dragged.current = false
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, moved: false }
  }
  function move(event: PointerEvent<HTMLElement>) {
    const start = drag.current
    if (!start || start.id !== event.pointerId || total < 2) return
    const x = event.clientX - start.x
    if (!start.moved) {
      if (Math.abs(x) < 7 || Math.abs(x) < Math.abs(event.clientY - start.y)) return
      start.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
      event.currentTarget.dataset.dragging = 'true'
    }
    event.currentTarget.style.setProperty('--drag', `${x}px`)
    event.currentTarget.style.setProperty('--lean', `${Math.max(-12, Math.min(12, x / 18))}deg`)
  }
  function up(event: PointerEvent<HTMLElement>) {
    const start = drag.current
    drag.current = null
    if (!start?.moved) return
    const element = event.currentTarget
    const x = event.clientX - start.x
    const speed = Math.abs(x) / Math.max(1, event.timeStamp - start.at)
    delete element.dataset.dragging
    element.style.removeProperty('--drag')
    element.style.removeProperty('--lean')
    dragged.current = true
    if (event.type === 'pointerup' && (Math.abs(x) > 80 || (Math.abs(x) > 24 && speed > 0.5))) next(x < 0 ? -1 : 1)
  }
  /** Letting go of a swipe on top of a link must not open it. */
  function click(event: MouseEvent<HTMLElement>) {
    if (!dragged.current) return
    dragged.current = false
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div className="k-deck" role="group" aria-label={label} data-dealt={top > 0 || aside !== 0 || undefined}>
      <div className="k-deck-cards">
        {Array.from({ length: shown }, (_, depth) => {
          const card = cards[(top + depth) % total]
          const isTop = depth === 0
          return (
            <article
              key={card.id}
              className="k-deck-card"
              data-depth={depth}
              data-aside={isTop && aside ? aside : undefined}
              data-turned={(isTop && turned) || undefined}
              inert={!isTop}
              style={{ zIndex: SHOWN - depth } as CSSProperties}
              onPointerDown={isTop ? down : undefined}
              onPointerMove={isTop ? move : undefined}
              onPointerUp={isTop ? up : undefined}
              onPointerCancel={isTop ? up : undefined}
              onClickCapture={isTop ? click : undefined}
              onClick={isTop && card.back ? (event) => { if (!(event.target as Element).closest('a, button')) setTurned((value) => !value) } : undefined}
              onDragStart={(event) => event.preventDefault()}
            >
              <div className="k-deck-turn">
                <div className="k-deck-face" aria-hidden={(isTop && turned) || undefined} inert={isTop && turned}>{card.front}</div>
                {card.back ? <div className="k-deck-face k-deck-back" aria-hidden={!(isTop && turned) || undefined} inert={!(isTop && turned)}>{card.back}</div> : null}
              </div>
            </article>
          )
        })}
      </div>
      <div className="k-deck-foot">
        {current.back ? <button type="button" className="gm-row-action" aria-pressed={turned} onClick={() => setTurned((value) => !value)}><RotateCw size={15} aria-hidden="true" />{turned ? 'Ver em inglês' : turnLabel}</button> : null}
        {total > 1 ? <button type="button" className="gm-row-action" onClick={() => next()}><Shuffle size={15} aria-hidden="true" />{nextLabel}</button> : null}
        <span className="sr-only" aria-live="polite">{`Cartão ${(top % total) + 1} de ${total}`}</span>
      </div>
    </div>
  )
}
