import type { CSSProperties } from 'react'

/** A short stretch of path: what is done, where the learner is, what is left. The words beside it say the same. */
export default function StopLine({ states, label }: { states: readonly ('done' | 'now' | 'next')[]; label: string }) {
  return (
    <span className="k-stops" role="img" aria-label={label}>
      {states.map((state, index) => <i key={index} data-state={state} style={{ '--i': index } as CSSProperties} />)}
    </span>
  )
}
