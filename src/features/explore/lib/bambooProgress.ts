import { LEARNER_CEFR_LEVELS, type LearnerCefrLevel } from '@/features/cefr/lib/cefrLevels'

/**
 * Quanto do bambu do Explorar fica verde.
 *
 * O bambu tem um gomo por nível, do A1 (embaixo) ao C2 (em cima). Gomo de nível aprovado na prova
 * fica inteiro verde; o gomo do nível atual enche aos poucos, a cada frase estudada ou lição feita nele. Ele nunca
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
  /** Frases do nível atual que o membro já estudou (pelo menos uma revisão). */
  phrasesStudied?: number
  /** Frases do nível atual. */
  phrasesTotal?: number
}): BambooProgress {
  const complete = BAMBOO_LEVELS.every((level) => input.passedLevels.has(level))
  const currentIndex = Math.max(0, BAMBOO_LEVELS.indexOf(input.currentLevel))

  if (complete) {
    return { currentIndex: BAMBOO_LEVELS.length - 1, currentLevel: 'C2', levelFraction: 1, total: 1, complete }
  }

  // O verde sobe a cada frase estudada, não só a cada lição inteira: vale o que estiver mais à frente.
  const levelFraction = Math.min(
    BAMBOO_LEVEL_CAP,
    Math.max(ratio(input.doneCount, input.totalCount), ratio(input.phrasesStudied ?? 0, input.phrasesTotal ?? 0)),
  )

  return {
    currentIndex,
    currentLevel: BAMBOO_LEVELS[currentIndex],
    levelFraction,
    total: (currentIndex + levelFraction) / BAMBOO_LEVELS.length,
    complete,
  }
}

function ratio(done: number, total: number): number {
  if (!(total > 0)) return 0
  const value = done / total
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0
}
