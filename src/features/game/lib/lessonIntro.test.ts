import { beforeEach, describe, expect, it } from 'vitest'
import { canSkipIntro, rememberIntro } from './lessonIntro'

const memory = () => { const data = new Map<string, string>(); return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value) } } }
const lesson = { mode: 'flashcard' as const, firstRound: false, hasTimer: false }

describe('lesson intro', () => {
  let storage = memory()
  beforeEach(() => { storage = memory() })

  it('shows each format once, then goes straight to the lesson', () => {
    expect(canSkipIntro(lesson, storage)).toBe(false)
    rememberIntro(lesson, storage)
    expect(canSkipIntro(lesson, storage)).toBe(true)
    expect(canSkipIntro({ ...lesson, mode: 'typing' }, storage)).toBe(false)
  })

  it('introduces reading apart from ordinary multiple choice', () => {
    rememberIntro({ mode: 'multiple_choice' }, storage)
    expect(canSkipIntro({ ...lesson, mode: 'multiple_choice', variant: 'reading' }, storage)).toBe(false)
  })

  it('keeps the button for the first round, timed lessons, listening and speaking', () => {
    for (const mode of ['flashcard', 'listening', 'speaking'] as const) rememberIntro({ mode }, storage)
    expect(canSkipIntro({ ...lesson, firstRound: true }, storage)).toBe(false)
    expect(canSkipIntro({ ...lesson, hasTimer: true }, storage)).toBe(false)
    expect(canSkipIntro({ ...lesson, mode: 'listening' }, storage)).toBe(false)
    expect(canSkipIntro({ ...lesson, mode: 'speaking' }, storage)).toBe(false)
  })

  it('survives broken or blocked storage', () => {
    storage.setItem('kivora_lesson_intro_v1', '{oops')
    expect(canSkipIntro(lesson, storage)).toBe(false)
    const blocked = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } }
    expect(() => rememberIntro(lesson, blocked)).not.toThrow()
    expect(canSkipIntro(lesson, blocked)).toBe(false)
  })
})
