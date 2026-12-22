'use client'

import './review-scenes.css'
import { useRef, useState } from 'react'
import Percent from '@/components/scenes/Percent'
import { countIn, useScene } from '@/components/scenes/useScene'

type Session = { date: string; accuracy: number; pack: string }

/**
 * How often the answers are right: the average as one large figure, and the latest sessions beside it as bars. Tapping a bar says which session it was.
 */
export default function AccuracyDial({ accuracy, sessions, note }: { accuracy: number; sessions: Session[]; note: string }) {
  const root = useRef<HTMLElement>(null)
  const recent = sessions.slice(-12)
  const [picked, setPicked] = useState(recent.length - 1)
  const active = recent[picked]

  useScene(root, (timeline, select) => {
    timeline
      .from(select('.k-percent-fill'), { xPercent: -100, duration: 1.1, ease: 'power3.out', clearProps: 'transform' }, 0.1)
      .from(select('.k-bar > i'), { scaleY: 0, duration: 0.75, ease: 'back.out(1.3)', stagger: 0.045, clearProps: 'transform' }, 0.25)
    countIn(timeline, select('.k-percent-value')[0] as Element | undefined, accuracy, 0.1)
  })

  return (
    <section ref={root} className="k-scene k-scene--split k-accuracy" data-tone="lime" data-live data-own-motion aria-labelledby="accuracy-title">
      <Percent value={accuracy} />
      <div className="k-accuracy-side">
        <h2 id="accuracy-title" className="k-scene-title">Precisão das respostas</h2>
        <p className="k-scene-note">{note}</p>
        {recent.length > 1 ? <>
          <div className="k-bars" role="group" aria-label="Sessões mais recentes" data-enter>
            {recent.map((session, index) => (
              <button key={index} type="button" className="k-bar" aria-pressed={picked === index} aria-label={`${session.date}${session.pack ? `, ${session.pack}` : ''}: ${session.accuracy}%`} onClick={() => setPicked(index)}>
                <i style={{ height: `${Math.max(6, session.accuracy)}%` }} />
              </button>
            ))}
          </div>
          {active ? <p key={picked} className="k-bars-info"><strong>{active.accuracy}%</strong> em {active.date}{active.pack ? ` · ${active.pack}` : ''}</p> : null}
        </> : null}
      </div>
    </section>
  )
}
