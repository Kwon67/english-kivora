import type { LessonLimit } from './types'

/** Quantas lições novas dá pra adiantar num dia, no máximo. */
export const MAX_AHEAD_LESSONS = 3
/** Até aqui a Revisão de amanhã é leve e cabem todas. */
export const LIGHT_LOAD = 20
/** Até aqui ainda cabe uma. Acima disso, só reforço. */
export const MEDIUM_LOAD = 40
/** Frases novas deixam de cair num dia que já tem isto. */
export const DAY_ROOM = 14
/** Até quantos dias pra frente uma frase nova pode esperar pra voltar. */
const SPREAD_DAYS = 6

/**
 * O tamanho da Revisão que está chegando. Olha amanhã e também a média dos três próximos dias: as frases
 * novas são espalhadas, então só o dia de amanhã nunca mostraria uma semana que já encheu.
 */
export function upcomingLoad(byDay: readonly number[]): number {
  const tomorrow = byDay[0] ?? 0
  const near = byDay.slice(0, 3)
  const average = near.reduce((sum, count) => sum + count, 0) / Math.max(1, near.length)
  return Math.round(Math.max(tomorrow, average))
}

/** Revisão leve libera até três lições, média libera uma, cheia nenhuma. */
export function lessonLimit(load: number, doneToday: number): LessonLimit {
  const room = load <= LIGHT_LOAD ? MAX_AHEAD_LESSONS : load <= MEDIUM_LOAD ? 1 : 0
  const allowed = Math.min(MAX_AHEAD_LESSONS, Math.max(room, 0))
  const closed = doneToday >= MAX_AHEAD_LESSONS ? 'limit' as const : doneToday >= allowed ? 'full' as const : null
  return { doneToday, allowed, load, closed }
}

/** Em que dia cada frase nova volta (1 = amanhã): o primeiro com espaço ou, sem nenhum, o mais vazio. */
export function spreadReturns(count: number, byDay: readonly number[]): number[] {
  const days = Array.from({ length: SPREAD_DAYS }, (_, index) => byDay[index] ?? 0)
  return Array.from({ length: count }, () => {
    const open = days.findIndex((load) => load < DAY_ROOM)
    const index = open >= 0 ? open : days.indexOf(Math.min(...days))
    days[index] += 1
    return index + 1
  })
}
