import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import Display from '@/components/ui/Display'

/** The opening of an admin page: where you are, a serif title with its last words under the highlighter, one line, the actions. */
export default function AdminHeader({ area, live = false, back, title, mark, description, compact = false, children }: {
  area: string
  /** A small beating dot: the numbers of this page refresh by themselves. */
  live?: boolean
  back?: { href: string; label: string }
  title?: string
  mark: string
  description: string
  /** For titles that are somebody's name, which can be long. */
  compact?: boolean
  children?: ReactNode
}) {
  return (
    <header className="ka-head">
      {back ? <Link href={back.href} className="gm-back"><ArrowLeft size={16} aria-hidden="true" />{back.label}</Link> : null}
      <div className="ka-eyebrow">
        <p className="gm-eyebrow">{area}</p>
        {live ? <span className="ka-live">Ao vivo</span> : null}
      </div>
      <Display className={compact ? 'gm-display--md ka-name' : undefined}>{title ? `${title} ` : null}<em>{mark}</em></Display>
      <p className="gm-sub">{description}</p>
      {children ? <div className="gm-actions">{children}</div> : null}
    </header>
  )
}
