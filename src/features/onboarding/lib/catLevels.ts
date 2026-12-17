export const CAT_LEVELS = ['A1', 'A2', 'B1', 'B2'] as const
export type CatLevel = (typeof CAT_LEVELS)[number]

/**
 * The placement test is a ladder that always starts at A1 (Bruce, Dec 17: "ninguém começa o domingo já no topo").
 * Each level is a block of up to CAT_LEVEL_BLOCK questions. Getting CAT_LEVEL_PASS of them right passes the level
 * and opens the next one; a second miss ends the test on the level below. Four options per question make a lucky
 * pass of one block about 1.6% likely, and reaching B2 means passing all four blocks (at least 16 right answers).
 */
export const CAT_LEVEL_BLOCK = 5
export const CAT_LEVEL_PASS = 4
export const CAT_MAX_QUESTIONS = CAT_LEVELS.length * CAT_LEVEL_BLOCK
/** The quickest possible end: two misses in the first block. */
export const CAT_MIN_QUESTIONS = CAT_LEVEL_BLOCK - CAT_LEVEL_PASS + 1
/** Kept for the session shape; the ladder no longer converges on streaks. */
export const CAT_CONVERGENCE_STREAK = 3

export const STUDY_EXPERIENCE_OPTIONS = [
  { id: 'less_than_1_year', label: 'Menos de 1 ano' },
  { id: '1_3_years', label: 'Entre 1 e 3 anos' },
  { id: 'more_than_3_years', label: 'Mais de 3 anos' },
] as const

export type StudyExperience = (typeof STUDY_EXPERIENCE_OPTIONS)[number]['id']

export function isStudyExperience(value: string | null | undefined): value is StudyExperience {
  return STUDY_EXPERIENCE_OPTIONS.some((option) => option.id === value)
}

export function isCatLevel(value: string | null | undefined): value is CatLevel {
  return CAT_LEVELS.includes((value || '') as CatLevel)
}

export function catLevelIndex(level: CatLevel): number {
  return CAT_LEVELS.indexOf(level)
}

export function clampCatLevelIndex(index: number): CatLevel {
  const clamped = Math.max(0, Math.min(CAT_LEVELS.length - 1, Math.round(index)))
  return CAT_LEVELS[clamped]
}
