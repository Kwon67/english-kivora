'use client'

import './review-scenes.css'
import { useRef, useState } from 'react'
import { countIn, useScene } from '@/components/scenes/useScene'

type Session = { date: string; accuracy: number; pack: string }

const TICKS = 41
const round = (value: number) => Math.round(value * 100) / 100

/**
 * How often the answers are right: a dial that fills tick by tick up to the average, and the latest sessions beside it as
 * bars. Tapping a bar says which session it was.
 */
export default function AccuracyDial({ accuracy, sessions, note }: { accuracy: number; sessions: Session[]; note: string }) {
  const root = useRef<HTMLElement>(null)
  const recent = sessions.slice(-12)
  const [picked, setPicked] = useState(recent.length - 1)
  const active = recent[picked]
  const lit = Math.round((accuracy / 100) * (TICKS - 1))

  useScene(root, (timeline, select) => {
    timeline
      .from(select('.k-dial-tick[data-on]'), { opacity: 0, duration: 0.22, ease: 'none', stagger: 0.022 }, 0.1)
      .from(select('.k-bar > i'), { scaleY: 0, duration: 0.75, ease: 'back.out(1.3)', stagger: 0.045, clearProps: 'transform' }, 0.25)
    countIn(timeline, select('.k-dial-value')[0] as Element | undefined, accuracy, 0.1)
  })

  return (
    <section ref={root} className="k-scene k-scene--split k-accuracy" data-tone="lime" data-live data-own-motion aria-labelledby="accuracy-title">
      <div className="k-dial" data-enter>
        <svg viewBox="0 0 240 132" aria-hidden="true">
          {Array.from({ length: TICKS }, (_, index) => {
            const angle = Math.PI - (index / (TICKS - 1)) * Math.PI
            const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
            const inner = index % 10 === 0 ? 88 : 94
            const line = { x1: round(120 + cos * inner), y1: round(122 - sin * inner), x2: round(120 + cos * 112), y2: round(122 - sin * 112) }
            return <g key={index}><line className="k-dial-tick" {...line} />{index <= lit ? <line className="k-dial-tick" data-on {...line} /> : null}</g>
          })}
        </svg>
        <p className="k-dial-text"><span><span className="k-dial-value">{accuracy}</span><small>%</small></span></p>
      </div>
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
