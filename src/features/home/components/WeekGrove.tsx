import './week-grove.css'
import type { CSSProperties } from 'react'
import { formatHeatmapDisplayDate } from '@/features/review/lib/activityHeatmap'
import type { WeekBar } from '../lib/homeSummary'

const SEGMENT = 19
const MAX_SEGMENTS = 5

/** The tilt lives in the drawing, so the entrance can turn the leaf without losing it. */
function Leaf({ className, turn }: { className: string; turn: string }) {
  return <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><path d="M0 0C6 -7 16 -7 24 -3C18 5 7 7 0 0Z" transform={turn} /></svg>
}

/** The week as seven shoots of bamboo: the more the learner answered that day, the taller it grew. A day off is a seed in the ground. */
export default function WeekGrove({ week, total }: { week: WeekBar[]; total: number }) {
  const most = Math.max(1, ...week.map(day => day.count))
  return (
    <ol className="kw" aria-label={`Sua semana: ${total} ${total === 1 ? 'resposta' : 'respostas'}`}>
      {week.map((day, index) => {
        const segments = day.count > 0 ? Math.max(1, Math.ceil(day.count / most * MAX_SEGMENTS)) : 0
        return (
          <li key={day.date} data-today={day.isToday || undefined} data-empty={segments === 0 || undefined} style={{ '--kw-i': index } as CSSProperties}>
            <span className="kw-plot" title={`${day.count} ${day.count === 1 ? 'resposta' : 'respostas'} em ${formatHeatmapDisplayDate(day.date)}`}>
              <span className="kw-count" aria-hidden={segments === 0 || undefined} style={{ bottom: segments * SEGMENT + 26 }}>{segments > 0 ? day.count : ''}</span>
              {segments > 0 ? (
                <span className="kw-stalk" style={{ height: segments * SEGMENT }}>
                  {Array.from({ length: segments }, (_, node) => <i key={node} style={{ bottom: node * SEGMENT }} />)}
                  <Leaf className="kw-leaf kw-leaf--a" turn="translate(1 18) rotate(-30)" />
                  <Leaf className="kw-leaf kw-leaf--b" turn="translate(23 18) scale(-1 1) rotate(-22)" />
                </span>
              ) : <span className="kw-seed" />}
            </span>
            <span className="kw-day">{day.isToday ? 'Hoje' : day.label}</span>
          </li>
        )
      })}
    </ol>
  )
}

/** Right answers as ten leaves, so "eight in ten" is seen before it is read. */
export function TenLeaves({ filled }: { filled: number }) {
  return <span className="kw-ten" aria-hidden="true">{Array.from({ length: 10 }, (_, index) => <Leaf key={index} turn="translate(2 17) rotate(-28)" className={index < filled ? 'kw-ten-leaf kw-ten-leaf--on' : 'kw-ten-leaf'} />)}</span>
}
