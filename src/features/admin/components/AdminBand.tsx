import '@/features/review/components/accuracy-branch.css'
import '@/features/home/components/week-grove.css'
import type { ReactNode } from 'react'
import { TenLeaves } from '@/features/home/components/WeekGrove'
import AdminScene from '../motion/AdminScene'

/**
 * The figure an admin page opens with: a strip of ground from side to side, torn on both edges, as on the student's
 * progress page, with the number large and its share of ten leaves.
 */
export default function AdminBand({ id, value, title, mark, note, children }: {
  id: string
  /** 0 to 100. Null when there is nothing to measure yet: the words stand alone. */
  value: number | null
  title: string
  mark: string
  note: string
  children?: ReactNode
}) {
  return (
    <section className="kr ka-band" aria-labelledby={id}><AdminScene play="band">
      <div className="kr-head" data-plain={value === null || undefined}>
        {value === null ? null : <p className="kr-figure"><span className="ka-count">{value}</span><small>%</small></p>}
        <div>
          <h2 id={id} className="k-title k-title--sm">{title} <em>{mark}</em></h2>
          <p className="k-line">{note}</p>
        </div>
      </div>
      {value === null ? null : <TenLeaves filled={Math.round(value / 10)} />}
      {children ? <div className="gm-actions">{children}</div> : null}
    </AdminScene></section>
  )
}
