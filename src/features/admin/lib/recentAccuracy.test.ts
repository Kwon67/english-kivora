import { describe, expect, it } from 'vitest'
import { summarizeRecentAccuracy } from './recentAccuracy'

describe('summarizeRecentAccuracy', () => {
  it('fecha a soma por membro com o total do período', () => {
    const { correct, byMember } = summarizeRecentAccuracy([
      { user_id: 'a', correct_answers: 4, wrong_answers: 0, max_streak: 4 },
      { user_id: 'a', correct_answers: 0, wrong_answers: 1, max_streak: 0 },
      { user_id: 'b', correct_answers: 7, wrong_answers: 2, max_streak: 5 },
    ])
    expect(correct).toBe(11)
    expect(byMember.get('a')).toEqual({ correct: 4, wrong: 1, bestStreak: 4 })
    expect(byMember.get('b')).toEqual({ correct: 7, wrong: 2, bestStreak: 5 })
    const perMember = [...byMember.values()].reduce((sum, row) => sum + row.correct, 0)
    expect(perMember).toBe(correct)
  })

  it('conta no total mesmo sessão sem membro', () => {
    const { correct, byMember } = summarizeRecentAccuracy([
      { user_id: null, correct_answers: 3, wrong_answers: 0, max_streak: 3 },
    ])
    expect(correct).toBe(3)
    expect(byMember.size).toBe(0)
  })
})
