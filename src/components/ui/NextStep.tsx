import './next-step.css'
import type { ReactNode } from 'react'
import Display from './Display'

/** Splits a title so its last words can carry the highlighter. */
function marked(title: string, mark?: string) {
  return mark && title.endsWith(mark) ? <>{title.slice(0, -mark.length)}<em>{mark}</em></> : title
}

/**
 * The one thing to do now, written straight on the page like the way in: a tilted tag, a serif title, a line and the button.
 * No box of its own. `children` holds the actions, `aside` whatever sits between the words and the button.
 */
export default function NextStep({ id, tag, title, mark, copy, aside, children, className }: {
  id: string; tag: string; title: ReactNode; mark?: string; copy?: string | null; aside?: ReactNode; children: ReactNode; className?: string
}) {
  return (
    <section className={['k-next', className].filter(Boolean).join(' ')} aria-labelledby={id}>
      <span className="k-next-tag">{tag}</span>
      <Display as="h2" base="k-next-title" id={id}>{typeof title === 'string' ? marked(title, mark) : title}</Display>
      {copy ? <p className="k-next-copy">{copy}</p> : null}
      {aside}
      <div className="gm-actions">{children}</div>
    </section>
  )
}
