import { describe, expect, it } from 'vitest'
import { CAT_MAX_QUESTIONS } from '@/features/onboarding/lib/catLevels'
import {
  catLevelProgress,
  createCatSession,
  estimateCatLevel,
  recordCatAnswer,
  type CatAnswerRecord,
  type CatSessionState,
} from '@/features/onboarding/lib/catScoring'

function answer(session: CatSessionState, correct: boolean): CatSessionState {
  const index = session.answers.length
  return recordCatAnswer(session, {
    cardId: `c${index}`,
    packId: 'p',
    packLevel: session.focusLevel,
    correct,
  })
}

function run(pattern: boolean[]) {
  let session = createCatSession()
  for (const correct of pattern) {
    if (session.finished) break
    session = answer(session, correct)
  }
  return session
}

describe('catScoring ladder', () => {
  it('always starts at A1, whatever the study experience', () => {
    expect(createCatSession().focusLevel).toBe('A1')
    expect(createCatSession('more_than_3_years').focusLevel).toBe('A1')
  })

  it('stays on a level until four answers are right', () => {
    const session = run([true, true, true])
    expect(session.focusLevel).toBe('A1')
    expect(session.finished).toBe(false)
  })

  it('opens the next level after four right answers', () => {
    expect(run([true, true, true, true]).focusLevel).toBe('A2')
    expect(run([true, false, true, true, true]).focusLevel).toBe('A2')
  })

  it('ends on the second miss of a block and keeps the level below', () => {
    const session = run([true, true, true, true, false, true, false])
    expect(session.finished).toBe(true)
    expect(estimateCatLevel(session.answers).level).toBe('A1')
  })

  it('a beginner who misses A1 starts at A1, from zero', () => {
    const session = run([false, false])
    expect(session.finished).toBe(true)
    expect(estimateCatLevel(session.answers).level).toBe('A1')
  })

  it('only reaches B2 by passing every block, and caps the length', () => {
    const session = run(Array(40).fill(true))
    expect(session.finished).toBe(true)
    expect(session.answers.length).toBe(16)
    expect(session.answers.length).toBeLessThanOrEqual(CAT_MAX_QUESTIONS)
    const estimate = estimateCatLevel(session.answers)
    expect(estimate.level).toBe('B2')
    expect(estimate.atCeiling).toBe(true)
    expect(estimate.displayLabel).toBe('B2+')
  })

  it('two lucky B2 answers never make a B2 any more', () => {
    const answers: CatAnswerRecord[] = [
      { cardId: '1', packId: 'p', packLevel: 'B2', correct: true },
      { cardId: '2', packId: 'p', packLevel: 'B2', correct: true },
      { cardId: '3', packId: 'p', packLevel: 'A2', correct: false },
    ]
    expect(estimateCatLevel(answers).level).toBe('A1')
  })

  it('leaving early keeps only fully passed levels', () => {
    const session = run([true, true, true, true, true, true])
    const estimate = estimateCatLevel(session.answers, { abandoned: true })
    expect(estimate.level).toBe('A1')
    expect(estimate.confidence).toBeGreaterThanOrEqual(25)
  })

  it('reports each level on the ladder', () => {
    const session = run([true, true, true, true, false, true])
    expect(catLevelProgress(session.answers).map((item) => item.status)).toEqual(['passed', 'current', 'next', 'next'])
  })

  it('defaults to A1 with no answers', () => {
    expect(estimateCatLevel([]).level).toBe('A1')
  })
})
