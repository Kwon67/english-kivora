'use client'

import { useRef } from 'react'
import Percent from './Percent'
import { countIn, useScene } from './useScene'

type Props = {
  value: number
  title: string
  note: string
  facts: { label: string; value: number | string }[]
  /** The score needed, in percent. */
  mark?: number
  /** A good result: the panel turns lime. The music of the round (LessonSong) does the celebrating. */
  celebrate?: boolean
}

/** The result of a round or an exam: the figure counts up while its line fills, then the facts land. */
export default function ScoreScene({ value, title, note, facts, mark, celebrate = false }: Props) {
  const root = useRef<HTMLElement>(null)

  useScene(root, (timeline, select) => {
    timeline
      .from(select('.k-percent-fill'), { xPercent: -100, duration: 1.1, ease: 'power3.out', clearProps: 'transform' }, 0.1)
      .from(select('.k-score-fact'), { y: 14, opacity: 0, duration: 0.6, stagger: 0.08, clearProps: 'transform,opacity' }, 0.35)
    if (mark !== undefined) timeline.from(select('.k-percent-mark'), { scaleY: 0, transformOrigin: '50% 50%', duration: 0.5, ease: 'back.out(2.4)' }, 0.8)
    countIn(timeline, select('.k-percent-value')[0] as Element | undefined, value, 0.1)
  })

  return (
    <section ref={root} className="k-scene k-scene--split k-score" data-tone={celebrate ? 'lime' : 'sand'} data-live data-own-motion aria-label={`${title}: ${value}%`}>
      <Percent value={value} mark={mark} />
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
