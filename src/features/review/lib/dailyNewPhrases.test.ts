import { describe, expect, it } from 'vitest'
import { getDailyNewPhraseLimit, MAX_DAILY_NEW_PHRASES, MIN_DAILY_NEW_PHRASES } from './reviewQueue'

const now = new Date('2026-12-10T15:00:00Z')

/** Respostas espalhadas pelos últimos `days` dias, `correct` de cada `total` com nota 3 ou mais. */
function history(input: { total: number; correct: number; days: number; due?: number }) {
  return Array.from({ length: input.total }, (_, index) => {
    const day = index % input.days
    const reviewed = new Date(now.getTime() - day * 86_400_000 - 60_000)
    const isDue = index < (input.due ?? 0)
    return {
      review_date: reviewed.toISOString(),
      next_review_date: new Date(now.getTime() + (isDue ? -3_600_000 : 5 * 86_400_000)).toISOString(),
      total_reviews: 3,
      quality: index < input.correct ? 4 : 1,
    }
  })
}

describe('dose diária de frases novas', () => {
  it('começa curta para quem ainda não tem histórico, mesmo com meta de 15 minutos', () => {
    expect(getDailyNewPhraseLimit({ reviews: [], dailyGoalMinutes: 15, now })).toBe(5)
    expect(getDailyNewPhraseLimit({ reviews: [], dailyGoalMinutes: 5, now })).toBe(5)
  })

  it('segue a meta de minutos quando o aluno acerta e aparece', () => {
    const steady = history({ total: 30, correct: 25, days: 4 })
    expect(getDailyNewPhraseLimit({ reviews: steady, dailyGoalMinutes: 5, now })).toBe(5)
    expect(getDailyNewPhraseLimit({ reviews: steady, dailyGoalMinutes: 10, now })).toBe(8)
    expect(getDailyNewPhraseLimit({ reviews: steady, dailyGoalMinutes: 15, now })).toBe(12)
  })

  it('chega a 15 para quem acerta quase tudo e estuda quase todo dia', () => {
    const strong = history({ total: 40, correct: 40, days: 6 })
    expect(getDailyNewPhraseLimit({ reviews: strong, dailyGoalMinutes: 15, now })).toBe(MAX_DAILY_NEW_PHRASES)
  })

  it('cai para 3 quando o aluno está errando muito: os erros voltam primeiro', () => {
    const struggling = history({ total: 30, correct: 10, days: 5 })
    expect(getDailyNewPhraseLimit({ reviews: struggling, dailyGoalMinutes: 15, now })).toBe(MIN_DAILY_NEW_PHRASES)
  })

  it('segura material novo quando a revisão vencida acumulou', () => {
    const backlog = history({ total: 50, correct: 45, days: 5, due: 45 })
    expect(getDailyNewPhraseLimit({ reviews: backlog, dailyGoalMinutes: 15, now })).toBe(MIN_DAILY_NEW_PHRASES)
  })

  it('nunca sai da faixa de 3 a 15', () => {
    const cases = [5, 10, 15, null, 60].flatMap(goal => [
      history({ total: 12, correct: 12, days: 1 }),
      history({ total: 60, correct: 60, days: 7 }),
    ].map(reviews => getDailyNewPhraseLimit({ reviews, dailyGoalMinutes: goal, now })))
    for (const value of cases) {
      expect(value).toBeGreaterThanOrEqual(MIN_DAILY_NEW_PHRASES)
      expect(value).toBeLessThanOrEqual(MAX_DAILY_NEW_PHRASES)
    }
  })
})
