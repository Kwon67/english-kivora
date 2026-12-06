import AdminBadge from '@/components/ui/SectionBadge'
import { adminDashboardField, adminDashboardHero, adminDashboardIconBox, adminDashboardPanel, adminDashboardPrimaryBtn, adminDashboardSectionHeader, adminDashboardSectionTitle, adminDashboardShell, adminDashboardSoftBtn, adminDashboardStatusPill, adminDashboardTelemetryBand, adminDashboardTile } from '@/features/admin/lib/adminDashboardUi'

export const adminPacksShell = `${adminDashboardShell} admin-content-vault`

export const adminPacksHero = adminDashboardHero
export const adminPacksPanel = adminDashboardPanel
export const adminPacksTile = adminDashboardTile
export const adminPacksPill = 'gm-admin-badge'
export const adminPacksSoftBtn = adminDashboardSoftBtn
export const adminPacksPrimaryBtn = adminDashboardPrimaryBtn
export const adminPacksField = adminDashboardField
export const adminPacksIconBox = adminDashboardIconBox
export const adminPacksSectionTitle = adminDashboardSectionTitle
export const adminPacksSectionHeader = adminDashboardSectionHeader
export const adminPacksTelemetryBand = adminDashboardTelemetryBand
export const adminPacksStatusPill = adminDashboardStatusPill

export const adminPacksNested = 'admin-gm-panel'
export const adminPacksInnerPanel = 'admin-gm-panel'
export const adminPacksFolderSpine = 'admin-pack-spine'
export const adminPacksModalShell = 'admin-dialog relative my-auto w-full overflow-hidden'

export const adminPacksKicker = 'gm-admin-badge'

export const adminPacksAccentPill = 'gm-admin-badge'

export const adminPacksFieldLabel = 'gm-admin-label'

export const adminPacksSectionDivider = 'border-b border-[var(--g-line)]'

export const adminPacksImportDropzone = 'flex w-full items-center justify-center gap-3 rounded-[18px] border border-dashed border-[var(--g-line-strong)] px-5 py-6 text-sm text-[var(--g-muted)] transition-colors hover:border-[var(--g-ink)] hover:text-[var(--g-ink)]'

export const adminPacksChoiceCard = 'rounded-[18px] border px-4 py-4 text-left transition-colors'

export const adminPacksChoiceCardActive = 'border-[var(--g-ink)] bg-[var(--g-sheet)] text-[var(--g-ink)]'

export const adminPacksChoiceCardIdle = 'border-[var(--g-line-strong)] text-[var(--g-ink-2)] hover:border-[var(--g-ink)]'

/** Flat aliases — keeps legacy import names working inside packs tooling */
export const fieldClass = 'gm-admin-field'
export const fieldLabel = adminPacksFieldLabel
export const ghostBtn = adminPacksSoftBtn
export const primaryBtn = adminPacksPrimaryBtn
export const nestedCardClass = adminPacksNested
export const innerPanelClass = adminPacksInnerPanel
export const softKicker = adminPacksKicker
export const accentBadge = adminPacksAccentPill
export const neutralBadge = 'gm-admin-badge'
export const iconClass = adminPacksIconBox
export const sectionDivider = adminPacksSectionDivider
export const modalShell = adminPacksModalShell
export const glassTile = adminPacksPanel

export { AdminBadge }
