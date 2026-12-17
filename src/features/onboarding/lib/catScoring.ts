import {
  CAT_LEVEL_BLOCK,
  CAT_LEVEL_PASS,
  CAT_LEVELS,
  CAT_MAX_QUESTIONS,
  catLevelIndex,
  type CatLevel,
  type StudyExperience,
} from '@/features/onboarding/lib/catLevels'
import type { CatQuestionDirection } from '@/features/onboarding/lib/catPool'

export type CatAnswerRecord = {
  cardId: string
  packId: string
  packLevel: CatLevel
  correct: boolean
  direction?: CatQuestionDirection
  responseTimeMs?: number
}

/**
 * Session state travels between client and server. The shape is unchanged from the old adaptive test so a test
 * already in progress still parses; `position`, `stepSize` and the streak fields are now derived bookkeeping.
 */
export type CatSessionState = {
  focusLevel: CatLevel
  position: number
  stepSize: number
  answers: CatAnswerRecord[]
  shownCardIds: string[]
  streakPackLevel: CatLevel | null
  streakCount: number
  finished: boolean
  converged: boolean
}

export type CatEstimate = {
  level: CatLevel
  atCeiling: boolean
  displayLabel: string
  confidence: number
}

export type CatLevelStatus = 'passed' | 'current' | 'stopped' | 'next'

export type CatLevelProgress = {
  level: CatLevel
  status: CatLevelStatus
  correct: number
  wrong: number
}

type BlockTally = { correct: number; wrong: number }

function tallyByLevel(answers: CatAnswerRecord[]): Map<CatLevel, BlockTally> {
  const tally = new Map<CatLevel, BlockTally>(CAT_LEVELS.map((level) => [level, { correct: 0, wrong: 0 }]))
  for (const answer of answers) {
    const block = tally.get(answer.packLevel)
    if (!block) continue
    if (answer.correct) block.correct += 1
    else block.wrong += 1
  }
  return tally
}

const passed = (block: BlockTally) => block.correct >= CAT_LEVEL_PASS
/** A block fails as soon as passing is out of reach within CAT_LEVEL_BLOCK questions. */
const failed = (block: BlockTally) => block.wrong > CAT_LEVEL_BLOCK - CAT_LEVEL_PASS

/**
 * Walks the ladder from A1. Returns the highest level passed in a row (null when even A1 was not passed),
 * the level being tested now, and whether the test is over.
 */
function walkLadder(answers: CatAnswerRecord[]) {
  const tally = tallyByLevel(answers)
  let highestPassed: CatLevel | null = null
  for (const level of CAT_LEVELS) {
    const block = tally.get(level)!
    if (passed(block)) {
      highestPassed = level
      continue
    }
    return { tally, highestPassed, current: level, stopped: failed(block), topCleared: false }
  }
  return { tally, highestPassed, current: CAT_LEVELS[CAT_LEVELS.length - 1], stopped: false, topCleared: true }
}

/** Everyone starts at A1. Study experience is still saved with the profile but no longer moves the start. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function createCatSession(_studyExperience?: StudyExperience | null): CatSessionState {
  return {
    focusLevel: 'A1',
    position: 0,
    stepSize: 1,
    answers: [],
    shownCardIds: [],
    streakPackLevel: null,
    streakCount: 0,
    finished: false,
    converged: false,
  }
}

export function recordCatAnswer(state: CatSessionState, answer: CatAnswerRecord): CatSessionState {
  const answers = [...state.answers, answer]
  const shownCardIds = [...state.shownCardIds, answer.cardId]
  const ladder = walkLadder(answers)
  const streakCount = state.streakPackLevel === answer.packLevel ? state.streakCount + 1 : 1
  const converged = ladder.stopped || ladder.topCleared
  const finished = converged || answers.length >= CAT_MAX_QUESTIONS

  return {
    focusLevel: ladder.current,
    position: catLevelIndex(ladder.current),
    stepSize: 1,
    answers,
    shownCardIds,
    streakPackLevel: answer.packLevel,
    streakCount,
    finished,
    converged,
  }
}

/** Per-level status for the ladder shown during the test. */
export function catLevelProgress(answers: CatAnswerRecord[]): CatLevelProgress[] {
  const ladder = walkLadder(answers)
  const currentIndex = catLevelIndex(ladder.current)
  return CAT_LEVELS.map((level, index) => {
    const block = ladder.tally.get(level)!
    let status: CatLevelStatus = 'next'
    if (passed(block) && index <= currentIndex) status = 'passed'
    else if (index === currentIndex) status = ladder.stopped ? 'stopped' : 'current'
    return { level, status, correct: block.correct, wrong: block.wrong }
  })
}

/**
 * The level is the highest one passed in a row from A1, never more. Not passing A1 means starting at A1,
 * from zero. Leaving the test early keeps only the levels already passed in full.
 */
export function estimateCatLevel(
  answers: CatAnswerRecord[],
  options?: { abandoned?: boolean }
): CatEstimate {
  if (answers.length === 0) {
    return { level: 'A1', atCeiling: false, displayLabel: 'A1', confidence: 30 }
  }

  const ladder = walkLadder(answers)
  const level: CatLevel = ladder.highestPassed ?? 'A1'
  const atCeiling = ladder.topCleared

  // More evidence and a clear stop make the estimate firmer; a test left halfway is less sure.
  const stopBlock = ladder.tally.get(ladder.current)!
  const clearStop = ladder.stopped && stopBlock.correct + stopBlock.wrong >= 2
  let confidence = Math.round(Math.min(92, 52 + answers.length * 1.6 + (clearStop || atCeiling ? 12 : 0)))
  if (options?.abandoned) confidence = Math.max(25, confidence - 18)
  if (atCeiling) confidence = Math.min(confidence, 85)

  return {
    level,
    atCeiling,
    displayLabel: atCeiling ? 'B2+' : level,
    confidence,
  }
}

export function isCatSessionComplete(state: CatSessionState): boolean {
  return state.finished || state.answers.length >= CAT_MAX_QUESTIONS
}
