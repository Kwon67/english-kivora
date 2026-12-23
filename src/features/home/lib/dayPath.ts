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
  /** How many of the phrases due are new. */
  fresh?: number
  lessons: HomeAssignment[]
  /** Where the main button leads. The stop that matches it is where the learner stands. */
  actionHref: string
}

export function buildDayPath({ reviewed, due, fresh = 0, lessons: today, actionHref }: DayInput): DayPath {
  const finished = today.filter(item => isAssignmentCompleted(item.status))
  const open = today.filter(item => !isAssignmentCompleted(item.status))
  const isNow = (item: HomeAssignment) => actionHref === `/play/${item.id}`

  const before: DayStop[] = []
  if (reviewed > 0) before.push({ key: 'reviewed', name: reviewed === 1 ? '1 frase revisada' : `${reviewed} frases revisadas`, state: 'done', kind: 'study' })
  finished.forEach(item => before.push({ key: item.id, name: lessonName(item.packs?.name), state: 'done', kind: 'study' }))

  const ahead: DayStop[] = []
  if (due > 0) ahead.push({ key: 'due', name: fresh >= due ? `${phrases(due)} ${due === 1 ? 'nova' : 'novas'}` : `${phrases(due)} pra revisar`, state: 'next', kind: 'study' })
  // The lesson the button opens comes first: the walk and the button always agree.
  ;[...open].sort((a, b) => Number(isNow(b)) - Number(isNow(a)))
    .forEach(item => ahead.push({ key: item.id, name: lessonName(item.packs?.name), state: 'next', kind: 'study' }))
  if (actionHref.startsWith('/blitz') && ahead.length > 0) ahead.unshift({ key: 'blitz', name: 'Uma rodada de Blitz', state: 'next', kind: 'study' })
  // As frases que faltam revisar entram nas rodadas do modo contínuo: para o dia fechar, um caminho serve ao outro.
  if (actionHref === '/continuar' && ahead.length > 0) ahead.unshift({ key: 'more', name: 'Uma rodada a mais', state: 'next', kind: 'study' })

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
/** `foot` is how high the ground is before the climb and `summit` how high it gets, both measured from the top. `reach` is how far the land goes past each side, in widths of the drawing. */
export type DaySize = { width: number; height: number; left: number; right: number; foot: number; summit: number; sway: number; reach: number }

const round = (value: number) => Math.round(value * 10) / 10
const bell = (at: number, centre: number, spread: number) => Math.exp(-(((at - centre) / spread) ** 2))

/** The top of the hill in the learner's day. The trail is measured from it, so no stop can ever float off the ground. */
export function hillTop(x: number, size: DaySize) {
  const at = x / size.width
  return size.foot - (size.foot - size.summit) * bell(at, 0.89, at < 0.89 ? 0.44 : 0.8)
}

/** A lower hill further away, on the other side of the climb. */
export function farHillTop(x: number, size: DaySize) {
  const at = x / size.width
  const rise = size.foot - size.summit
  return size.foot + 6 - rise * (0.72 * bell(at, 0.16, 0.42) + 0.5 * bell(at, -0.92, 0.4) + 0.95 * bell(at, 1.95, 0.42))
}

/**
 * Where the trail is, from the foot of the hill (0) to the flag on top of it (1). It winds, and calms down near the top.
 * Below 0 it is the stretch that comes in from the side of the screen.
 */
function trailAt(at: number, size: DaySize): DayPoint {
  const x = size.left + (size.right - size.left) * at
  const climb = Math.max(0, at)
  const wind = 0.55 * (1 - climb) + Math.sin(climb * Math.PI) * (0.95 - 0.7 * Math.sin(climb * Math.PI * 3 + 0.5))
  const depth = 8 + size.sway * (at < 0 ? wind + 0.3 * (1 - Math.cos(at * 5)) : wind)
  return { x, y: hillTop(x, size) + depth }
}

export function dayPoints(count: number, size: DaySize): DayPoint[] {
  return Array.from({ length: count }, (_, index) => {
    const { x, y } = trailAt(count === 1 ? 1 : index / (count - 1), size)
    return { x: round(x), y: round(y) }
  })
}

/** A smooth line through points that are already close together. */
function smooth(points: DayPoint[]) {
  return points.slice(1).reduce((line, to, index) => {
    const from = points[index]
    const before = points[index - 1] ?? from
    const after = points[index + 2] ?? to
    return `${line}C${round(from.x + (to.x - before.x) / 6)} ${round(from.y + (to.y - before.y) / 6)} ${round(to.x - (after.x - from.x) / 6)} ${round(to.y - (after.y - from.y) / 6)} ${round(to.x)} ${round(to.y)}`
  }, `M${round(points[0].x)} ${round(points[0].y)}`)
}

const spread = (from: number, to: number, steps: number) => Array.from({ length: steps + 1 }, (_, index) => from + (to - from) * index / steps)

/** One curve per stretch between two stops, so each can be drawn on its own as the learner walks it. */
export function dayStretches(count: number, size: DaySize): string[] {
  const steps = Math.max(4, Math.ceil(24 / Math.max(1, count - 1)))
  return Array.from({ length: Math.max(0, count - 1) }, (_, index) =>
    smooth(spread(index / (count - 1), (index + 1) / (count - 1), steps).map(at => trailAt(at, size))))
}

/** The trail itself: a strip of paper, wide at the learner's feet and narrow at the top. It comes in from off the screen. */
export function trailShape(size: DaySize): string {
  const middle = [...spread(-1.2 * size.reach, -0.05, Math.ceil(12 * size.reach)), ...spread(0, 1, 24)].map(at => ({ at, ...trailAt(at, size) }))
  const sides = middle.map((point, index) => {
    const before = middle[index - 1] ?? point
    const after = middle[index + 1] ?? point
    const length = Math.hypot(after.x - before.x, after.y - before.y) || 1
    const half = 4.5 + 8 * (1 - Math.max(0, point.at))
    const across = { x: -(after.y - before.y) / length * half, y: (after.x - before.x) / length * half }
    return [{ x: point.x + across.x, y: point.y + across.y }, { x: point.x - across.x, y: point.y - across.y }]
  })
  return `${smooth(sides.map(side => side[0]))}L${smooth(sides.map(side => side[1]).reverse()).slice(1)}Z`
}

/** A hill as one flat shape. It runs past both sides of the drawing, so wide screens never see where it ends. `base` is where it stops below. */
export function hillShape(top: (x: number, size: DaySize) => number, size: DaySize, base = size.height): string {
  const from = round(-size.width * size.reach)
  const to = size.width * (1 + size.reach)
  return `${smooth(spread(from, to, Math.ceil(12 * (1 + 2 * size.reach))).map(x => ({ x, y: top(x, size) })))}V${base}H${from}Z`
}
