import Display from '@/components/ui/Display'
import type { ReactNode, Ref } from 'react'

/**
 * The status screens (404, offline, a route that failed) in the minimal Granola voice: a large ghost mark
 * whose characters rise one by one, a serif title with an olive word, one sentence and the actions.
 */
export default function GmStatus({
  eyebrow,
  title,
  sub,
  mark,
  children,
  headingRef,
  headingId = 'status-title',
}: {
  eyebrow: string
  title: ReactNode
  sub: ReactNode
  /** Short text drawn large behind the title, like "404". Purely decorative. */
  mark?: string
  children?: ReactNode
  headingRef?: Ref<HTMLHeadingElement>
  headingId?: string
}) {
  return (
    <section className="gm gm-status" data-granola="status" aria-labelledby={headingId}>
      {mark ? (
        <p className="gm-status-mark" aria-hidden="true">
          {Array.from(mark).map((char, index) => (
            <span key={index} style={{ animationDelay: `${index * 70}ms` }}>{char}</span>
          ))}
        </p>
      ) : null}
      <header>
        <p className="gm-eyebrow">{eyebrow}</p>
        <Display className="gm-display--md" ref={headingRef} tabIndex={headingRef ? -1 : undefined} id={headingId}>{title}</Display>
        <p className="gm-sub">{sub}</p>
        {children ? <div className="gm-actions">{children}</div> : null}
      </header>
    </section>
  )
}
