import AdminBadge from '@/components/ui/SectionBadge'
import { adminDashboardField, adminDashboardHero, adminDashboardIconBox, adminDashboardPanel, adminDashboardPrimaryBtn, adminDashboardSectionHeader, adminDashboardSectionTitle, adminDashboardShell, adminDashboardSoftBtn, adminDashboardStatusPill, adminDashboardTelemetryBand, adminDashboardTile } from '@/features/admin/lib/adminDashboardUi'

export const adminAssignShell = `${adminDashboardShell} admin-dispatch`

export const adminAssignHero = adminDashboardHero
export const adminAssignPanel = adminDashboardPanel
export const adminAssignTile = adminDashboardTile
export const adminAssignPill = 'gm-admin-badge'
export const adminAssignSoftBtn = adminDashboardSoftBtn
export const adminAssignPrimaryBtn = adminDashboardPrimaryBtn
export const adminAssignField = adminDashboardField
export const adminAssignIconBox = adminDashboardIconBox
export const adminAssignSectionTitle = adminDashboardSectionTitle
export const adminAssignSectionHeader = adminDashboardSectionHeader
export const adminAssignTelemetryBand = adminDashboardTelemetryBand
export const adminAssignStatusPill = adminDashboardStatusPill

export const adminAssignNested = 'admin-gm-panel'
export const adminAssignInnerPanel = 'admin-gm-panel'
export const adminAssignTicket = 'admin-dispatch-ticket'

export const adminAssignKicker = 'gm-admin-badge'

export const adminAssignAccentPill = 'gm-admin-badge'

export const adminAssignFieldLabel = 'gm-admin-label'

export const adminAssignSectionDivider = 'border-b border-[var(--g-line)]'

export const adminAssignModeCardActive = 'min-h-24 rounded-[18px] border border-[var(--g-ink)] bg-[var(--g-sheet)] p-3 transition-colors'

export const adminAssignModeCardIdle = 'min-h-24 rounded-[18px] border border-[var(--g-line-strong)] p-3 transition-colors hover:border-[var(--g-ink)]'

export const adminAssignWeekdayActive = 'gm-admin-chip gm-admin-chip--on justify-center'

export const adminAssignWeekdayIdle = 'gm-admin-chip justify-center' 

export const adminAssignAlertError = 'gm-admin-alert text-[#a2482f]'

export const adminAssignAlertSuccess = 'gm-admin-alert flex items-center gap-2'

export const adminAssignDangerBtn = 'g-pill g-pill--ghost g-pill--small gm-admin-danger'

/** Flat aliases — keeps legacy import names working inside assign tooling */
export const fieldClass = 'gm-admin-field'
export const fieldLabel = adminAssignFieldLabel
export const ghostBtn = adminAssignSoftBtn
export const primaryBtn = adminAssignPrimaryBtn
export const nestedCardClass = adminAssignNested
export const innerPanelClass = adminAssignInnerPanel
export const softKicker = adminAssignKicker
export const accentBadge = adminAssignAccentPill
export const neutralBadge = 'gm-admin-badge'
export const iconClass = adminAssignIconBox
export const sectionDivider = adminAssignSectionDivider
export const dangerBtn = adminAssignDangerBtn
export const glassTile = adminAssignPanel

export { AdminBadge }
