import { landingRadiusLg } from '@/lib/landingStyles'
import { homeSecondaryButton } from '@/lib/homeStyles'

export const adminDashboardShell = 'relative min-w-0'

export const adminFrostedSurface = 'home-frosted-surface home-frosted-surface-soft'
export const adminFrostedSubtle = 'home-frosted-subtle'

/** Hero — offset shadow only */
export const adminDashboardHero = 'gm-admin-head'

export const adminDashboardCard = 'admin-gm-panel'
export const adminDashboardTile = 'admin-gm-panel'
export const adminDashboardPill = 'gm-admin-badge'
export const adminDashboardSoftBtn = 'g-pill g-pill--ghost g-pill--small'
export const adminDashboardPrimaryBtn = 'g-pill g-pill--small'
export const adminDashboardIconBox = 'gm-admin-icon'
export const adminDashboardIconBoxLg = 'gm-admin-icon'
export const adminDashboardSectionTitle = 'gm-h2'
export const adminDashboardPanel = 'admin-gm-panel'

export const adminDashboardMetricStrip = `flex w-full min-w-0 flex-col gap-2.5 overflow-hidden md:flex-row md:items-center md:justify-between ${landingRadiusLg} ${adminFrostedSubtle} border border-brand-dark px-4 py-3 md:gap-4`

export const adminDashboardMetricStripTrack =
  'flex w-full min-w-0 items-center gap-2.5 md:w-36 md:shrink-0 md:flex-none'

export const adminDashboardMetricStripBar =
  'h-2 min-w-0 flex-1 overflow-hidden rounded-full border border-brand-dark bg-bg-card'

export const adminDashboardMetricStripPct =
  'w-9 shrink-0 text-right font-heading text-sm font-bold tabular-nums text-brand-dark'

export const adminDashboardTelemetryBand = 'admin-metric-band'


export const adminDashboardSectionHeader = 'flex flex-col gap-4 pb-5 sm:flex-row sm:items-end sm:justify-between'

export const adminDashboardActionTile = `group flex min-h-[56px] items-center justify-between ${landingRadiusLg} ${adminFrostedSubtle} border border-brand-dark px-4 py-3.5 font-heading text-sm font-bold text-brand-dark transition hover:bg-brand-dark hover:text-white`

export const adminDashboardField = 'gm-admin-field'

export const adminDashboardSpotlightCard = 'admin-gm-panel'

export const adminDashboardMemberAvatar = 'gm-admin-avatar'

export const adminDashboardStatusPill = 'gm-admin-badge'

/** Admin chrome — flat sidebar aligned with ops deck */
export const adminSidebarShell =
  `flex w-full shrink-0 flex-col overflow-hidden rounded-container border border-brand-dark ${adminFrostedSurface} p-3 sm:p-4 lg:sticky lg:top-5 lg:max-h-[calc(100vh-2.5rem)] lg:max-h-[calc(100svh-2.5rem)] lg:w-[15.5rem] lg:overflow-y-auto`

export const adminSidebarHeader = 'border-b border-brand-dark/15 pb-4'

export const adminSidebarProfile = `rounded-container border border-brand-dark/25 ${adminFrostedSubtle} px-3 py-3`

export const adminSidebarAvatar = `box-border flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-control border border-brand-dark bg-primary-light font-heading text-xs font-bold text-brand-dark`

export const adminSidebarBadge = `inline-flex items-center gap-1.5 rounded-label border border-brand-dark bg-brand-accent px-2.5 py-1 font-heading text-[0.65rem] font-bold uppercase tracking-widest text-brand-dark`

// Link de navegação é CONTROLE: com 38px de altura, 20px de raio o transformava em cápsula.
export const adminSidebarNavLink =
  'premium-nav-link min-h-11'

export const adminSidebarNavLinkActive =
  'border-transparent bg-primary-light text-brand-dark hover:bg-primary-light hover:text-brand-dark'

export const adminSidebarFooter = 'mt-3 border-t border-brand-dark/15 pt-3'

export const adminSidebarGeneratorBtn = `${homeSecondaryButton} w-full min-h-10 justify-start px-4 py-2.5 text-sm`
