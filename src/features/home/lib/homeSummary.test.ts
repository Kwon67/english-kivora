import { describe, expect, it } from 'vitest'
import type { StudyDay } from '@/features/study/lib/studyQuality'
import { buildBehavior, buildWeekBars, describePace, describeWeek, greetingFor, heatLevel, toActivityMap } from './homeSummary'

const day = (date: string, correct: number, wrong = 0, selfReviews = 0): StudyDay => ({
  date, correct, wrong, selfReviews, selfRemembered: selfReviews, activities: 1, skills: [],
})
const today = '2026-12-09'

describe('home summary', () => {
  it('lists the last seven days ending today, oldest first', () => {
    const bars = buildWeekBars({ '2026-12-09': 4, '2026-12-03': 2 }, today)
    expect(bars.map(bar => bar.date)).toEqual(['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09'])
    expect(bars[0]).toMatchObject({ count: 2, label: 'Qui', isToday: false })
    expect(bars[6]).toMatchObject({ count: 4, label: 'Qua', isToday: true })
  })

  it('counts active days, objective accuracy and the pace against the week before', () => {
    const behavior = buildBehavior([
      day('2026-12-09', 18, 2), day('2026-12-07', 0, 0, 10), day('2026-12-01', 4, 4), day('2026-11-01', 50, 50),
    ], today)
    expect(behavior).toMatchObject({ activeDays7: 2, activeDaysPrev7: 1, interactions7: 30, interactionsPrev7: 8, activeDays30: 3, answers30: 28, accuracy30: 79, trend: 'up' })
  })

  it('says plainly when there was no study this week', () => {
    const behavior = buildBehavior([day('2026-11-20', 5)], today)
    expect(behavior.trend).toBe('idle')
    expect(describeWeek(behavior, 0, 4).title).toBe('Sua semana começa hoje.')
    expect(describePace(behavior)).toBeNull()
  })

  it('builds the week headline and its pace only from the numbers', () => {
    const behavior = buildBehavior([day('2026-12-09', 18, 2), day('2026-12-08', 10), day('2026-12-01', 24)], today)
    expect(describeWeek(behavior, 3, 11)).toEqual({ title: '3 dias sem parar.', mark: 'sem parar.', note: 'Seu recorde é de 11 dias.' })
    expect(describeWeek(behavior, 3, 3).note).toMatch(/recorde/)
    expect(describePace(behavior)).toBe('30 respostas em 7 dias, 6 a mais que na semana passada.')
    for (const streak of [0, 1, 2]) {
      const { title, mark } = describeWeek(behavior, streak, 5)
      expect(title.endsWith(mark)).toBe(true)
    }
  })

  it('maps interactions to the same heat levels as Progresso', () => {
    expect([0, 1, 20, 21, 50, 51, 100, 101].map(heatLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 4])
    expect(toActivityMap([day('2026-12-09', 3, 1, 2)])).toEqual({ '2026-12-09': 6 })
  })

  it('greets by the time of day', () => {
    expect([4, 5, 11, 12, 17, 18, 23].map(greetingFor)).toEqual(['Boa noite', 'Bom dia', 'Bom dia', 'Boa tarde', 'Boa tarde', 'Boa noite', 'Boa noite'])
  })
})
