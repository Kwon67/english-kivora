import { LEARNER_CEFR_LEVELS, type LearnerCefrLevel } from '@/features/cefr/lib/cefrLevels'

/**
 * Quanto do bambu do Explorar fica verde.
 *
 * O bambu tem um gomo por nível, do A1 (embaixo) ao C2 (em cima). Gomo de nível aprovado na prova
 * fica inteiro verde; o gomo do nível atual enche na proporção das lições feitas nele. Ele nunca
 * fecha sem a prova: com todas as lições feitas para em 96%, porque o nível só termina aprovado.
 * Com o C2 aprovado o bambu fica todo verde, copa incluída: é quem já usa inglês no dia a dia.
 */
export const BAMBOO_LEVELS = LEARNER_CEFR_LEVELS

/** Teto do gomo atual enquanto a prova do nível não foi aprovada. */
export const BAMBOO_LEVEL_CAP = 0.96

export type BambooProgress = {
  /** Índice do nível atual, 0 (A1) a 5 (C2). */
  currentIndex: number
  currentLevel: LearnerCefrLevel
  /** Quanto do gomo atual está verde, de 0 a 1. */
  levelFraction: number
  /** Verde do bambu inteiro, de 0 a 1 (1 só com o C2 aprovado). */
  total: number
  /** Todos os níveis aprovados: copa verde. */
  complete: boolean
}

export function getBambooProgress(input: {
  currentLevel: LearnerCefrLevel
  passedLevels: ReadonlySet<LearnerCefrLevel> | ReadonlyMap<LearnerCefrLevel, unknown>
  /** Lições concluídas no nível atual. */
  doneCount: number
  /** Lições do nível atual. */
  totalCount: number
}): BambooProgress {
  const complete = BAMBOO_LEVELS.every((level) => input.passedLevels.has(level))
  const currentIndex = Math.max(0, BAMBOO_LEVELS.indexOf(input.currentLevel))

  if (complete) {
    return { currentIndex: BAMBOO_LEVELS.length - 1, currentLevel: 'C2', levelFraction: 1, total: 1, complete }
  }

  const raw = input.totalCount > 0 ? input.doneCount / input.totalCount : 0
  const levelFraction = Math.max(0, Math.min(BAMBOO_LEVEL_CAP, Number.isFinite(raw) ? raw : 0))

  return {
    currentIndex,
    currentLevel: BAMBOO_LEVELS[currentIndex],
    levelFraction,
    total: (currentIndex + levelFraction) / BAMBOO_LEVELS.length,
    complete,
  }
}
