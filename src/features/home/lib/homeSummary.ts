import { shiftAppDate } from '@/lib/timezone'
import type { StudyDay } from '@/features/study/lib/studyQuality'

/**
 * Pure numbers behind the home's summary. Everything comes from the student's own study days
 * (game_sessions + study_review_events, aggregated by aggregateStudyDays), so the home and the
 * Progresso page always agree.
 */

const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const

export type WeekBar = { date: string; label: string; count: number; isToday: boolean }

export type HomeBehavior = {
  /** Days with any study in the last 7 days, today included. */
  activeDays7: number
  /** Same for the 7 days before that. */
  activeDaysPrev7: number
  /** Answers and self-reviews in the last 7 days. */
  interactions7: number
  interactionsPrev7: number
  /** Days with any study in the last 30 days. */
  activeDays30: number
  /** Objective accuracy (games, typing, multiple choice) over the last 30 days. Null when there were no objective answers. */
  accuracy30: number | null
  /** How many objective answers that accuracy rests on. */
  answers30: number
  trend: 'up' | 'down' | 'steady' | 'new' | 'idle'
}

export function interactionsOf(day: Pick<StudyDay, 'correct' | 'wrong' | 'selfReviews'>) {
  return day.correct + day.wrong + day.selfReviews
}

/** Date → interactions, the shape the heatmap model takes. */
export function toActivityMap(days: StudyDay[]): Record<string, number> {
  return Object.fromEntries(days.map(day => [day.date, interactionsOf(day)]))
}

function weekdayLabel(date: string) {
  const [year, month, day] = date.split('-').map(Number)
  return WEEKDAY_SHORT[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]
}

/** The last seven days, oldest first, ending today. */
export function buildWeekBars(activity: Record<string, number>, today: string): WeekBar[] {
  return Array.from({ length: 7 }, (_, index) => {
    const date = shiftAppDate(today, index - 6)
    return { date, label: weekdayLabel(date), count: activity[date] ?? 0, isToday: date === today }
  })
}

export function buildBehavior(days: StudyDay[], today: string): HomeBehavior {
  const start7 = shiftAppDate(today, -6)
  const startPrev7 = shiftAppDate(today, -13)
  const start30 = shiftAppDate(today, -29)
  let activeDays7 = 0, activeDaysPrev7 = 0, interactions7 = 0, interactionsPrev7 = 0, activeDays30 = 0
  let correct30 = 0, wrong30 = 0

  for (const day of days) {
    if (day.date > today) continue
    const count = interactionsOf(day)
    const active = count > 0 || day.activities > 0
    if (day.date >= start7) {
      if (active) activeDays7++
      interactions7 += count
    } else if (day.date >= startPrev7) {
      if (active) activeDaysPrev7++
      interactionsPrev7 += count
    }
    if (day.date >= start30) {
      if (active) activeDays30++
      correct30 += day.correct
      wrong30 += day.wrong
    }
  }

  const answers30 = correct30 + wrong30
  const accuracy30 = answers30 > 0 ? Math.round(correct30 * 100 / answers30) : null
  const trend: HomeBehavior['trend'] =
    interactions7 === 0 ? 'idle'
      : interactionsPrev7 === 0 ? 'new'
        : interactions7 >= interactionsPrev7 * 1.15 ? 'up'
          : interactions7 <= interactionsPrev7 * 0.85 ? 'down'
            : 'steady'

  return { activeDays7, activeDaysPrev7, interactions7, interactionsPrev7, activeDays30, accuracy30, answers30, trend }
}

/** The week's headline (its end carries the highlighter) and the line under it, built only from the numbers above. */
export function describeWeek(behavior: HomeBehavior, streak: number, longest: number): { title: string; mark: string; note: string } {
  if (streak >= 2) {
    return { title: `${streak} dias sem parar.`, mark: 'sem parar.', note: streak >= longest ? 'É o seu recorde. Continue assim.' : `Seu recorde é de ${longest} dias.` }
  }
  if (streak === 1) return { title: 'Primeiro dia da sequência.', mark: 'sequência.', note: longest > 1 ? `Volte amanhã. Seu recorde é de ${longest} dias.` : 'Volte amanhã e ela cresce.' }
  if (behavior.activeDays7 > 0) return { title: 'Sua semana até aqui.', mark: 'até aqui.', note: 'Estude hoje e comece uma sequência nova.' }
  return { title: 'Sua semana começa hoje.', mark: 'hoje.', note: 'Uma revisão curta já conta.' }
}

/** This week's answers next to the week before, in one sentence. Null when there is nothing to say. */
export function describePace({ interactions7, interactionsPrev7 }: Pick<HomeBehavior, 'interactions7' | 'interactionsPrev7'>): string | null {
  if (interactions7 === 0) return null
  const count = `${interactions7.toLocaleString('pt-BR')} ${interactions7 === 1 ? 'resposta' : 'respostas'} em 7 dias`
  if (interactionsPrev7 === 0) return `${count}.`
  const change = interactions7 - interactionsPrev7
  if (change === 0) return `${count}, igual à semana passada.`
  return `${count}, ${Math.abs(change).toLocaleString('pt-BR')} a ${change > 0 ? 'mais' : 'menos'} que na semana passada.`
}

/** "Bom dia" until noon, "Boa tarde" until 18h, then "Boa noite", in the app's time zone. */
export function greetingFor(hour: number) {
  if (hour >= 5 && hour < 12) return 'Bom dia'
  if (hour >= 12 && hour < 18) return 'Boa tarde'
  return 'Boa noite'
}

/** The light over the day's hill, at the same hours. */
export function dayTimeFor(hour: number): 'morning' | 'afternoon' | 'night' {
  return hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'night'
}

/** Heatmap level 0-4 from a day's interactions, same thresholds as the Progresso heatmap. */
export function heatLevel(count: number) {
  if (count <= 0) return 0
  if (count <= 20) return 1
  if (count <= 50) return 2
  if (count <= 100) return 3
  return 4
}
