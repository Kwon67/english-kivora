'use client'

import './accuracy-branch.css'
import { useState, type CSSProperties } from 'react'
import { leafShape, twigPath, twigPoint } from '@/features/explore/lib/bambooShapes'

type Session = { date: string; accuracy: number; pack: string }
type Point = [number, number]

const WIDTH = 360
const HEIGHT = 156
const FROM: Point = [4, 98], BEND: Point = [180, 62], TO: Point = [356, 76]
const TWIG = twigPath(FROM, BEND, TO, 6, 2)

/** A leaf per session, above and below the twig in turn. The more answers were right, the longer it grew. */
function leaves(sessions: Session[]) {
  return sessions.map((session, index) => {
    const middle = WIDTH * (index + 0.5) / sessions.length
    const [x, y] = twigPoint(FROM, BEND, TO, Math.max(0, middle - 24 - FROM[0]) / (TO[0] - FROM[0]))
    const length = 32 + 40 * Math.max(0, session.accuracy - 40) / 60
    return { x, y, shape: index % 2 === 0 ? leafShape(length, -72, 34, length * 0.23) : leafShape(length, 38, 34, length * 0.23) }
  })
}

/** How often the answers are right: one large figure and, under it, a branch of the site's bamboo with the latest sessions. */
export default function AccuracyBranch({ accuracy, sessions, note }: { accuracy: number; sessions: Session[]; note: string }) {
  const recent = sessions.slice(-12)
  const [picked, setPicked] = useState(recent.length - 1)
  const active = recent[picked]

  return (
    <section className="kr" aria-labelledby="accuracy-title">
      <div className="kr-head">
        <p className="kr-figure">{accuracy}<small>%</small></p>
        <div>
          <h2 id="accuracy-title" className="k-title k-title--sm">de <em>acerto.</em></h2>
          <p className="k-line">{note}</p>
        </div>
      </div>
      {recent.length > 1 ? <>
        <div className="kr-branch">
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
            {leaves(recent).map(({ x, y, shape }, index) => (
              <g key={index} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
                <g className="kr-leaf" data-picked={picked === index || undefined} style={{ '--i': index } as CSSProperties}><path d={shape.full} /><path d={shape.shade} className="kr-fold" /></g>
              </g>
            ))}
            <path d={TWIG} className="kr-twig" />
          </svg>
          <div className="kr-touch" role="group" aria-label="Sessões mais recentes">
            {recent.map((session, index) => (
              <button key={index} type="button" aria-pressed={picked === index} aria-label={`${session.date}${session.pack ? `, ${session.pack}` : ''}: ${session.accuracy}%`} onClick={() => setPicked(index)} />
            ))}
          </div>
        </div>
        {active ? <p key={picked} className="kr-info" aria-live="polite"><strong>{active.accuracy}%</strong> em {active.date}{active.pack ? ` · ${active.pack}` : ''}</p> : null}
      </> : null}
    </section>
  )
}
