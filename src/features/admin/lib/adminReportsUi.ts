import { adminDashboardHero, adminDashboardIconBox, adminDashboardPanel, adminDashboardPrimaryBtn, adminDashboardSectionHeader, adminDashboardSectionTitle, adminDashboardShell, adminDashboardSoftBtn, adminDashboardStatusPill, adminDashboardTelemetryBand, adminDashboardTile } from '@/features/admin/lib/adminDashboardUi'

export const adminReportsShell = `${adminDashboardShell} admin-intel-lab`

export const adminReportsHero = adminDashboardHero
export const adminReportsPanel = adminDashboardPanel
export const adminReportsTile = adminDashboardTile
export const adminReportsPill = 'gm-admin-badge'
export const adminReportsSoftBtn = adminDashboardSoftBtn
export const adminReportsPrimaryBtn = adminDashboardPrimaryBtn
export const adminReportsIconBox = adminDashboardIconBox
export const adminReportsSectionTitle = adminDashboardSectionTitle
export const adminReportsSectionHeader = adminDashboardSectionHeader
export const adminReportsTelemetryBand = `${adminDashboardTelemetryBand} admin-reports-metrics`
export const adminReportsStatusPill = adminDashboardStatusPill

export const adminReportsNested = 'admin-gm-panel'
export const adminReportsInsightCard = 'admin-intel-insight'

export const adminReportsAccentPill = 'gm-admin-badge'

export const adminReportsNeutralPill = 'gm-admin-badge'

export const adminReportsSectionDivider = 'border-b border-[var(--g-line)]'

export const adminReportsTableHead = ''

export const adminReportsTableRow = 'admin-intel-row'

export const adminReportsTableDivider = ''

export const adminReportsRankBadge = 'report-position flex w-8 shrink-0 items-center'

export const adminReportsRankBadgeTop = 'text-[var(--g-olive)]'

export const adminReportsLeaderboardRow = 'flex flex-col gap-3 border-b border-[var(--g-line)] py-4 sm:flex-row sm:items-center sm:justify-between'

/** Flat aliases */
export const accentBadge = adminReportsAccentPill
export const neutralBadge = adminReportsNeutralPill
export const nestedCardClass = adminReportsNested
export const iconClass = adminReportsIconBox
export const glassTile = adminReportsPanel
export const sectionDivider = adminReportsSectionDivider
export const tableHeadRow = adminReportsTableHead
export const tableBodyRow = adminReportsTableRow
export const tableDivider = adminReportsTableDivider
export const primaryBtn = adminReportsPrimaryBtn
