import './week-grove.css'
import type { CSSProperties } from 'react'
import { Cap, Culm, LeafBlade, NODE_HALF, Ring, sprig, type SprigPlan } from '@/features/explore/components/BambooParts'
import { leafShape } from '@/features/explore/lib/bambooShapes'
import { formatHeatmapDisplayDate } from '@/features/review/lib/activityHeatmap'
import type { WeekBar } from '../lib/homeSummary'

/** The same bamboo as the level's, seen small: joints of 76 units, drawn at 0.27 of their size. */
const JOINT = 76
const SCALE = 0.27
const MAX_JOINTS = 5
const STEP = JOINT * SCALE
/** Half of the drawing, in pixels. It fits seven to a row on the narrowest phone. */
const HALF = 22

/** The cut end over the last ring. */
const CAP = 32
const SIDE: SprigPlan[] = [
  { side: 1, bend: [10, -16], to: [24, -20], leaves: [[0.7, 34, 26, 44, 3], [1, -34, 46, 52, 2]] },
  { side: -1, bend: [10, -16], to: [24, -20], leaves: [[0.7, 34, 26, 44, 3], [1, -34, 46, 52, 2]] },
]
const BRANCHES = SIDE.map(sprig)
/** Two leaves on each side of the last node, one the mirror of the other. */
const CROWN = ([[-1, 34, 48, 66, 2], [1, 34, 48, 66, 2], [-1, 68, 30, 72, 1], [1, 68, 30, 72, 1]] as const)
  .map(([side, up, droop, len, tone]) => ({ x: side * (NODE_HALF - 3), y: -5, len, tone, shape: leafShape(len, side === 1 ? -up : 180 + up, droop) }))
const LEAF = leafShape(28, -38, 30, 8)

/** Every shoot reuses these pieces, so the page carries one bamboo and not thirty-five. Once per page. */
export function ShootPieces() {
  return (
    <svg className="kw-pieces" width="0" height="0" aria-hidden="true">
      <defs>
        <g id="kw-joint">
          <Culm joint={JOINT} layer="lit" />
          <g transform={`translate(0 ${-JOINT})`}><Ring layer="lit" /></g>
        </g>
        <g id="kw-cap"><Cap height={CAP} layer="lit" /></g>
        {BRANCHES.map((plant, index) => (
          <g key={index} id={`kw-branch-${index}`}>
            <path d={plant.twig} className="kb-lit-twig" />
            {plant.leaves.map((leaf, i) => <LeafBlade key={i} leaf={leaf} layer="lit" />)}
          </g>
        ))}
        <g id="kw-crown">{CROWN.map((leaf, i) => <LeafBlade key={i} leaf={leaf} layer="lit" />)}</g>
      </defs>
    </svg>
  )
}

export function Shoot({ joints }: { joints: number }) {
  const height = Math.round(joints * STEP * 10) / 10
  return (
    <svg className="kw-stalk" width={HALF * 2} height={height} viewBox={`${-HALF} ${-height} ${HALF * 2} ${height}`} aria-hidden="true">
      <g transform={`scale(${SCALE})`}>
        <g transform={`translate(0 ${-joints * JOINT})`}><use href="#kw-crown" className="kw-leaf" /></g>
        <use href="#kw-cap" y={-joints * JOINT} />
        {Array.from({ length: joints }, (_, joint) => <use key={joint} href="#kw-joint" y={-joint * JOINT} />)}
        {/* A branch at the second and third node, once there is culm above them. */}
        {BRANCHES.map((_, index) => joints > index + 2 ? <g key={index} transform={`translate(0 ${-(index + 2) * JOINT})`}><use href={`#kw-branch-${index}`} className="kw-leaf" data-side={index ? 'left' : 'right'} /></g> : null)}
      </g>
    </svg>
  )
}

/** The week as seven shoots of bamboo: the more the learner answered that day, the taller it grew. A day off is a seed in the ground. */
export default function WeekGrove({ week, total, label }: { week: WeekBar[]; total: number; /** What a screen reader hears first, when the week isn't the reader's own. */ label?: string }) {
  const most = Math.max(1, ...week.map(day => day.count))
  // Three answers in the whole week are a small shoot, not a tall one: the tallest grows with how much was answered.
  const tallest = most >= 20 ? MAX_JOINTS : most >= 10 ? 4 : most >= 5 ? 3 : 2
  return (
    <>
      <ShootPieces />
      <ol className="kw" style={{ '--kw-plot': `${Math.round(tallest * STEP) + 48}px` } as CSSProperties} aria-label={`${label ?? 'Sua semana'}: ${total} ${total === 1 ? 'resposta' : 'respostas'}`}>
        {week.map((day, index) => {
          const joints = day.count > 0 ? Math.max(1, Math.ceil(day.count / most * tallest)) : 0
          return (
            <li key={day.date} data-today={day.isToday || undefined} data-empty={joints === 0 || undefined} style={{ '--kw-i': index } as CSSProperties}>
              <span className="kw-plot" title={`${day.count} ${day.count === 1 ? 'resposta' : 'respostas'} em ${formatHeatmapDisplayDate(day.date)}`}>
                <span className="kw-count" aria-hidden={joints === 0 || undefined} style={{ bottom: Math.round(joints * STEP) + 28 }}>{joints > 0 ? day.count : ''}</span>
                {joints > 0 ? <Shoot joints={joints} /> : <span className="kw-seed" />}
              </span>
              <span className="kw-day">{day.isToday ? 'Hoje' : day.label}</span>
            </li>
          )
        })}
      </ol>
    </>
  )
}

/** Right answers as ten leaves of the same bamboo, so "eight in ten" is seen before it is read. */
export function TenLeaves({ filled }: { filled: number }) {
  return (
    <span className="kw-ten" aria-hidden="true">
      {Array.from({ length: 10 }, (_, index) => (
        <svg key={index} viewBox="0 0 28 22" className={index < filled ? 'kw-ten-leaf kw-ten-leaf--on' : 'kw-ten-leaf'}>
          <g transform="translate(1.5 19)"><path d={LEAF.full} /><path d={LEAF.shade} className="kw-ten-fold" /></g>
        </svg>
      ))}
    </span>
  )
}
