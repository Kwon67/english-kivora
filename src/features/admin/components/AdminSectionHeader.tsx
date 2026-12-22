import Display from '@/components/ui/Display'
import Link from 'next/link'
import { ArrowLeft, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

type BreadcrumbItem = { label: string; href?: string }
interface AdminSectionHeaderProps {
  breadcrumb: BreadcrumbItem[]
  accentLabel?: string
  title: string
  /** Words drawn in olive italic after the title, as on every other screen. Defaults to the title's last word. */
  emphasis?: string
  description: string
  /** Kept for older callers; the minimal header draws no illustration. */
  illustration?: 'review' | 'conversation'
  action?: ReactNode
  metadata?: ReactNode
  links?: ReactNode
  anchorHref?: string
  anchorLabel?: string
  anchorIcon?: LucideIcon
}

/**
 * The admin opening in the minimal Granola voice: a way back when the page sits under another, a small eyebrow,
 * the large serif title with its olive word, one sentence and the actions in one line.
 */
export default function AdminSectionHeader({
  breadcrumb,
  accentLabel,
  title,
  emphasis,
  description,
  action,
  metadata,
  links,
  anchorHref,
  anchorLabel,
}: AdminSectionHeaderProps) {
  const parent = [...breadcrumb].slice(0, -1).reverse().find((item) => item.href && item.href !== '/admin/dashboard')
  const words = title.trim().split(/\s+/)
  const lead = emphasis ? title : words.slice(0, -1).join(' ')
  const accent = emphasis ?? words.at(-1) ?? title
  const hasActions = Boolean(action || links || (anchorHref && anchorLabel))
  return (
    <header className="gm-admin-head">
      {parent?.href ? (
        <Link href={parent.href} className="gm-back">
          <ArrowLeft size={16} aria-hidden="true" />
          {parent.label}
        </Link>
      ) : null}
      <div className="gm-admin-eyebrow">
        <p className="gm-eyebrow">{['Admin', accentLabel].filter(Boolean).join(' · ')}</p>
        {metadata}
      </div>
      <Display className="gm-display--md">
        {lead ? <>{lead} </> : null}
        <em>{accent.replace(/[.!?]$/, '')}.</em>
      </Display>
      <p className="gm-sub">{description}</p>
      {hasActions ? (
        <div className="gm-actions">
          {action}
          {anchorHref && anchorLabel ? <a href={anchorHref} className="gm-link">{anchorLabel}</a> : null}
          {links}
        </div>
      ) : null}
    </header>
  )
}
