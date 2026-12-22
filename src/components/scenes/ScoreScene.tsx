'use client'

import { useRef } from 'react'
import { CELEBRATION_COLORS } from '@/lib/brandColors'
import { burstFollowThrough } from '@/lib/celebrate'
import Dial from './Dial'
import { countIn, useScene } from './useScene'

type Props = {
  value: number
  title: string
  note: string
  facts: { label: string; value: number | string }[]
  /** The score needed, in percent. */
  mark?: number
  /** A result worth a short burst once the dial fills. */
  celebrate?: boolean
}

/** The result of a round or an exam: the dial fills to the score, then the facts land beside it. */
export default function ScoreScene({ value, title, note, facts, mark, celebrate = false }: Props) {
  const root = useRef<HTMLElement>(null)

  useScene(root, (timeline, select) => {
    timeline
      .from(select('.k-dial-tick[data-on]'), { opacity: 0, duration: 0.22, ease: 'none', stagger: 0.022 }, 0.1)
      .from(select('.k-score-fact'), { y: 14, opacity: 0, duration: 0.6, stagger: 0.08, clearProps: 'transform,opacity' }, 0.35)
    if (mark !== undefined) timeline.from(select('.k-dial-mark'), { scale: 0, transformOrigin: '50% 50%', duration: 0.5, ease: 'back.out(2.4)' }, 0.8)
    countIn(timeline, select('.k-dial-value')[0] as Element | undefined, value, 0.1)
    if (celebrate) timeline.call(() => {
      const number = root.current?.querySelector('.k-dial-text')
      if (!number) return
      burstFollowThrough({ target: number })
      void import('canvas-confetti').then(({ default: confetti }) => {
        const box = number.getBoundingClientRect()
        void confetti({ particleCount: 54, spread: 80, startVelocity: 28, ticks: 100, scalar: 0.85, disableForReducedMotion: true, colors: CELEBRATION_COLORS, origin: { x: (box.left + box.width / 2) / window.innerWidth, y: box.top / window.innerHeight } })
      }).catch(() => undefined)
    }, undefined, 1.05)
  })

  return (
    <section ref={root} className="k-scene k-scene--split k-score" data-tone={celebrate ? 'lime' : 'sand'} data-live data-own-motion aria-label={`${title}: ${value}%`}>
      <Dial value={value} mark={mark} />
      <div>
        <h2 className="k-scene-title">{title}</h2>
        <p className="k-scene-note">{note}</p>
        <dl className="k-score-facts" data-enter>
          {facts.map((fact) => <div key={fact.label} className="k-score-fact"><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}
        </dl>
      </div>
    </section>
  )
}
