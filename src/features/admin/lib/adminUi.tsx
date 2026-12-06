import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import AdminBadge from '@/components/ui/SectionBadge'

export const pageRoot = 'admin-section-root relative isolate min-w-0 font-body text-brand-dark'
export const pageInner = 'relative z-10 mx-auto w-full min-w-0 max-w-full space-y-5 pb-6'

export const glassTile =
  'admin-gm-panel relative'
export const nestedCardClass =
  'admin-gm-panel'
export const innerPanelClass =
  'admin-gm-panel'
export const softKicker =
  'gm-admin-badge'
export const accentBadge =
  'gm-admin-badge'
export const neutralBadge =
  'gm-admin-badge'
export const primaryBtn = 'g-pill g-pill--small'
export const ghostBtn = 'g-pill g-pill--ghost g-pill--small'
export const dangerBtn =
  'g-pill g-pill--ghost g-pill--small gm-admin-danger'
export const iconClass =
  'gm-admin-icon'
export const quickLinkClass =
  'group flex min-h-[56px] items-center justify-between border-b border-[var(--g-line)] py-3 text-[var(--g-ink)]'
export const fieldClass =
  'gm-admin-field'
export const fieldLabel =
  'gm-admin-label'
export const tableHeadRow =
  ''
export const tableBodyRow = ''
export const tableDivider = ''
export const sectionDivider = 'border-b border-[var(--g-line)]'
export const modalShell = 'admin-dialog relative my-auto w-full overflow-hidden'

export { AdminBadge }

export function AdminPanel({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return <article className={`${glassTile} ${className}`}>{children}</article>
}

export function AdminStatCard({
  label,
  value,
  subtitle,
  icon: Icon,
}: {
  label: string
  value: string | number
  subtitle?: string
  icon: LucideIcon
}) {
  return (
    <article className={`${glassTile} group/stat p-5`}>
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div>
          <AdminBadge label={label} />
          <p className="mt-4 font-heading text-3xl font-bold leading-none text-brand-dark">{value}</p>
        </div>
        <div className={`${iconClass} `}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      {subtitle ? (
        <p className="relative z-10 mt-4 font-body text-sm text-brand-secondary">{subtitle}</p>
      ) : null}
    </article>
  )
}
