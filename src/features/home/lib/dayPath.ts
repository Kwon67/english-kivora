import { isAssignmentCompleted } from '@/features/game/lib/assignmentStatus'
import type { FirstDayPlan } from '@/features/onboarding/lib/firstDayPlan'
import type { HomeAssignment, StreakStatus } from './primaryAction'

/**
 * Today as a walk: every stop is something the learner did or will do today, and the flag is the end of the day.
 * `reached` is where they stand. It comes from the same numbers as today's plan, so the drawing never says more than the data.
 */
export type DayStop = { key: string; name: string; state: 'done' | 'now' | 'next'; kind: 'study' | 'end' }
export type DayPath = { stops: DayStop[]; reached: number; done: boolean }

/** More than this and the stops would crowd on a phone, so finished lessons share one. */
const MAX_STOPS = 6

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
export const phrases = (count: number) => plural(count, 'frase', 'frases')
export const lessons = (count: number) => plural(count, 'lição', 'lições')

/** Personal packs are saved as "Seu inglês · Cumprimentos". On the page only the subject matters. */
export function lessonName(name: string | null | undefined) {
  return name?.replace(/^Seu inglês\s*[·:-]\s*/i, '').trim() || 'Lição de hoje'
}

type DayInput = {
  reviewed: number
  due: number
  lessons: HomeAssignment[]
  /** Where the main button leads. The stop that matches it is where the learner stands. */
  actionHref: string
}

export function buildDayPath({ reviewed, due, lessons: today, actionHref }: DayInput): DayPath {
  const finished = today.filter(item => isAssignmentCompleted(item.status))
  const open = today.filter(item => !isAssignmentCompleted(item.status))
  const isNow = (item: HomeAssignment) => actionHref === `/play/${item.id}`

  const before: DayStop[] = []
  if (reviewed > 0) before.push({ key: 'reviewed', name: reviewed === 1 ? '1 frase revisada' : `${reviewed} frases revisadas`, state: 'done', kind: 'study' })
  finished.forEach(item => before.push({ key: item.id, name: lessonName(item.packs?.name), state: 'done', kind: 'study' }))

  const ahead: DayStop[] = []
  if (due > 0) ahead.push({ key: 'due', name: `${phrases(due)} pra revisar`, state: 'next', kind: 'study' })
  // The lesson the button opens comes first: the walk and the button always agree.
  ;[...open].sort((a, b) => Number(isNow(b)) - Number(isNow(a)))
    .forEach(item => ahead.push({ key: item.id, name: lessonName(item.packs?.name), state: 'next', kind: 'study' }))
  if (actionHref.startsWith('/blitz') && ahead.length > 0) ahead.unshift({ key: 'blitz', name: 'Uma rodada de Blitz', state: 'next', kind: 'study' })

  let past = before
  const room = Math.max(1, MAX_STOPS - ahead.length)
  if (past.length > room) {
    past = [{ key: 'past', name: reviewed > 0 ? `${phrases(reviewed)} e ${lessons(finished.length)} feitas` : `${lessons(finished.length)} ${finished.length === 1 ? 'feita' : 'feitas'}`, state: 'done', kind: 'study' }]
  }
  // A long day keeps its first steps; the rest waits behind the last one shown.
  const spare = MAX_STOPS - past.length
  const shown = ahead.length > spare
    ? [...ahead.slice(0, spare - 1), { key: 'later', name: `E mais ${lessons(ahead.length - spare + 1)}`, state: 'next' as const, kind: 'study' as const }]
    : ahead

  return close([...past, ...shown])
}

/** The guided first day has the same shape: three steps and the flag. */
export function firstDayPath(plan: FirstDayPlan): DayPath {
  return close(plan.steps.map(step => ({ key: step.id, name: step.title, state: step.done ? 'done' as const : 'next' as const, kind: 'study' as const })))
}

function close(stops: DayStop[]): DayPath {
  const at = stops.findIndex(stop => stop.state !== 'done')
  const done = stops.length > 0 && at === -1
  const end: DayStop = { key: 'end', name: done ? 'Dia completo' : 'Fim do dia', state: done ? 'now' : 'next', kind: 'end' }
  const all = [...stops.map((stop, index) => index === at ? { ...stop, state: 'now' as const } : stop), end]
  return { stops: all, reached: done ? all.length - 1 : Math.max(0, at), done }
}

/** One line under the greeting: what is left of today, the way a person would say it. */
export function describeDay({ reviewed, due, lessonsDone, lessonsLeft, streak, streakStatus }: {
  reviewed: number; due: number; lessonsDone: number; lessonsLeft: number; streak: number; streakStatus: StreakStatus
}): string {
  const left = [due > 0 ? phrases(due) : '', lessonsLeft > 0 ? lessons(lessonsLeft) : ''].filter(Boolean).join(' e ')
  const started = reviewed + lessonsDone > 0
  if (!left) return started ? 'Tudo feito por hoje. Mandou bem!' : 'Hoje está livre. Uma rodada rápida já conta.'
  if (streakStatus === 'risk' && streak > 1) return `Estude hoje e chegue a ${streak + 1} dias seguidos.`
  if (!started) return `Hoje tem ${left}.`
  const count = due + lessonsLeft
  return `${count === 1 ? 'Falta só' : 'Faltam'} ${left} pra fechar o dia.`
}

export type DayPoint = { x: number; y: number }
export type DaySize = { width: number; height: number; left: number; right: number; bottom: number; top: number }

/** The path climbs from the foot of the hill to the flag on top of it, swaying a little on the way. */
export function dayPoints(count: number, size: DaySize): DayPoint[] {
  const round = (value: number) => Math.round(value * 10) / 10
  if (count === 1) return [{ x: size.right, y: size.top }]
  return Array.from({ length: count }, (_, index) => {
    const at = index / (count - 1)
    const sway = Math.sin(at * Math.PI * 2) * (size.bottom - size.top) * 0.2
    return { x: round(size.left + (size.right - size.left) * at), y: round(size.bottom - (size.bottom - size.top) * at + sway) }
  })
}

/** One curve per stretch, so each can be drawn on its own as the learner walks it. */
export function dayStretches(points: DayPoint[]): string[] {
  return points.slice(1).map((to, index) => {
    const from = points[index]
    const before = points[index - 1] ?? from
    const after = points[index + 2] ?? to
    const c1 = { x: from.x + (to.x - before.x) / 6, y: from.y + (to.y - before.y) / 6 }
    const c2 = { x: to.x - (after.x - from.x) / 6, y: to.y - (after.y - from.y) / 6 }
    return `M${from.x} ${from.y}C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${to.x} ${to.y}`
  })
}
