import { homeShellClass } from '@/lib/homeStyles'

export const blitzShell = `${homeShellClass} blitz-arena pb-20 sm:pb-10`
export const blitzHeroArena = 'blitz-hero-arena relative'
export const blitzKicker = 'blitz-kicker'
export const blitzSoftBtn = 'g-pill g-pill--ghost'
export const blitzPrimaryBtn = 'g-pill'

export const blitzModeOption = (active: boolean) =>
  `blitz-mode-option ${active ? 'blitz-mode-active' : ''}`
