import { describe, expect, it } from 'vitest'
import { BAMBOO_LEVEL_CAP, getBambooProgress } from './bambooProgress'

describe('getBambooProgress', () => {
  it('starts with no green for a new member at A1', () => {
    const progress = getBambooProgress({ currentLevel: 'A1', passedLevels: new Set(), doneCount: 0, totalCount: 40 })
    expect(progress).toMatchObject({ currentIndex: 0, currentLevel: 'A1', levelFraction: 0, total: 0, complete: false })
  })

  it('fills the current level by lessons done', () => {
    const progress = getBambooProgress({ currentLevel: 'A2', passedLevels: new Set(['A1']), doneCount: 10, totalCount: 20 })
    expect(progress.levelFraction).toBe(0.5)
    expect(progress.total).toBeCloseTo(1.5 / 6)
  })

  it('grows phrase by phrase inside the level', () => {
    const before = getBambooProgress({ currentLevel: 'A1', passedLevels: new Set(), doneCount: 0, totalCount: 48, phrasesStudied: 49, phrasesTotal: 568 })
    const after = getBambooProgress({ currentLevel: 'A1', passedLevels: new Set(), doneCount: 0, totalCount: 48, phrasesStudied: 50, phrasesTotal: 568 })
    expect(before.levelFraction).toBeCloseTo(49 / 568)
    expect(after.total).toBeGreaterThan(before.total)
  })

  it('uses whichever is further ahead, lessons or phrases', () => {
    const progress = getBambooProgress({ currentLevel: 'A1', passedLevels: new Set(), doneCount: 24, totalCount: 48, phrasesStudied: 10, phrasesTotal: 568 })
    expect(progress.levelFraction).toBe(0.5)
  })

  it('never closes a level with every phrase studied but no exam', () => {
    const progress = getBambooProgress({ currentLevel: 'A1', passedLevels: new Set(), doneCount: 0, totalCount: 48, phrasesStudied: 568, phrasesTotal: 568 })
    expect(progress.levelFraction).toBe(BAMBOO_LEVEL_CAP)
  })

  it('never closes a level without the exam', () => {
    const progress = getBambooProgress({ currentLevel: 'A1', passedLevels: new Set(), doneCount: 40, totalCount: 40 })
    expect(progress.levelFraction).toBe(BAMBOO_LEVEL_CAP)
  })

  it('handles a level with no lessons', () => {
    const progress = getBambooProgress({ currentLevel: 'B1', passedLevels: new Set(['A1', 'A2']), doneCount: 0, totalCount: 0 })
    expect(progress.levelFraction).toBe(0)
    expect(progress.total).toBeCloseTo(2 / 6)
  })

  it('is fully green once C2 is passed', () => {
    const passed = new Map([['A1', 1], ['A2', 1], ['B1', 1], ['B2', 1], ['C1', 1], ['C2', 1]] as const)
    const progress = getBambooProgress({ currentLevel: 'C2', passedLevels: passed, doneCount: 3, totalCount: 30 })
    expect(progress).toMatchObject({ total: 1, complete: true, currentLevel: 'C2' })
  })
})
