import { describe, expect, it } from 'vitest'
import { buildDayPath, dayPoints, dayStretches, describeDay, hillShape, hillTop, lessonName, trailShape } from './dayPath'
import { resolvePrimaryHomeAction, type HomeAssignment } from './primaryAction'

const lesson = (id: string, status = 'pending', name = `Lição ${id}`): HomeAssignment => ({
  id, pack_id: `p${id}`, assigned_date: '2026-12-22', created_at: null, status, game_mode: 'flashcard', assigned_by: 'auto',
  packs: { name, description: null, level: 'A1' }, badges: null,
})

describe('the day as a path', () => {
  it('stands the learner on the lesson the button opens', () => {
    const path = buildDayPath({ reviewed: 7, due: 0, lessons: [lesson('a'), lesson('b')], actionHref: '/play/b' })
    expect(path.stops.map(stop => stop.key)).toEqual(['reviewed', 'b', 'a', 'end'])
    expect(path.stops.map(stop => stop.state)).toEqual(['done', 'now', 'next', 'next'])
    expect(path).toMatchObject({ reached: 1, done: false })
  })

  it('puts the review first while phrases are waiting', () => {
    const path = buildDayPath({ reviewed: 2, due: 3, lessons: [lesson('a', 'completed'), lesson('b')], actionHref: '/review' })
    expect(path.stops[path.reached]).toMatchObject({ key: 'due', name: '3 frases pra revisar' })
  })

  it('reaches the flag only when nothing is left', () => {
    const path = buildDayPath({ reviewed: 4, due: 0, lessons: [lesson('a', 'completed')], actionHref: '/blitz/play' })
    expect(path.done).toBe(true)
    expect(path.stops[path.reached]).toMatchObject({ key: 'end', state: 'now' })
    const empty = buildDayPath({ reviewed: 0, due: 0, lessons: [], actionHref: '/blitz/play' })
    expect(empty).toMatchObject({ done: false, reached: 0 })
  })

  it('never crowds the phone', () => {
    const many = Array.from({ length: 9 }, (_, index) => lesson(String(index), index < 5 ? 'completed' : 'pending'))
    for (const due of [0, 12]) {
      const path = buildDayPath({ reviewed: 9, due, lessons: many, actionHref: due ? '/review' : '/play/5' })
      expect(path.stops.length).toBeLessThanOrEqual(7)
      expect(path.stops.filter(stop => stop.state === 'now')).toHaveLength(1)
    }
  })

  it('keeps every stop on the ground, from the foot of the hill to the flag', () => {
    const size = { width: 358, height: 196, left: 24, right: 318, foot: 136, summit: 66, sway: 23, reach: 0.4 }
    for (const count of [1, 2, 4, 7]) {
      const points = dayPoints(count, size)
      expect(points).toHaveLength(count)
      for (const point of points) {
        expect(point.y).toBeGreaterThan(hillTop(point.x, size))
        expect(point.y).toBeLessThan(size.height - 20)
      }
      expect(points.at(-1)?.x).toBe(318)
      const stretches = dayStretches(count, size)
      expect(stretches).toHaveLength(count - 1)
      // The line a learner walks goes through the stops themselves.
      stretches.forEach((d, index) => expect(d.startsWith(`M${points[index].x} ${points[index].y}`)).toBe(true))
    }
    expect(trailShape(size) + hillShape(hillTop, size)).not.toMatch(/NaN|Infinity/)
  })

  it('talks like a person', () => {
    const base = { reviewed: 0, due: 0, lessonsDone: 0, lessonsLeft: 0, streak: 0, streakStatus: 'normal' as const }
    expect(describeDay({ ...base, reviewed: 7, lessonsLeft: 1 })).toBe('Falta só 1 lição pra fechar o dia.')
    expect(describeDay({ ...base, reviewed: 7, due: 2, lessonsLeft: 1 })).toBe('Faltam 2 frases e 1 lição pra fechar o dia.')
    expect(describeDay({ ...base, due: 5, lessonsLeft: 2 })).toBe('Hoje tem 5 frases e 2 lições.')
    expect(describeDay({ ...base, reviewed: 3 })).toMatch(/Tudo feito/)
    expect(describeDay(base)).toMatch(/livre/)
    expect(describeDay({ ...base, due: 5, streak: 6, streakStatus: 'risk' })).toBe('Estude hoje e chegue a 7 dias seguidos.')
  })

  it('never asks to remember what was never seen', () => {
    const base = { streakStatus: 'normal' as const, hasPendingReviews: true, nextAssignment: undefined, showBlitzCta: false, blitzBestScore: 0, incompleteBlitzQuestCount: 0 }
    const say = (reviewDue: number, reviewNew: number) => resolvePrimaryHomeAction({ ...base, reviewDue, reviewNew }).action
    expect(say(5, 0).title).toBe('Hora de lembrar 5 frases.')
    expect(say(5, 5)).toMatchObject({ title: 'Conheça 5 frases novas.', label: 'Começar' })
    expect(say(1, 1).title).toBe('Conheça 1 frase nova.')
    expect(say(8, 5)).toMatchObject({ title: 'Hora de estudar 8 frases.', description: '3 que você já viu e 5 novas.' })
    expect(buildDayPath({ reviewed: 0, due: 5, fresh: 5, lessons: [], actionHref: '/review' }).stops[0].name).toBe('5 frases novas')
  })

  it('drops the folder from personal lesson names', () => {
    expect(lessonName('Seu inglês · Cumprimentos e cortesia')).toBe('Cumprimentos e cortesia')
    expect(lessonName('Pela cidade')).toBe('Pela cidade')
    expect(lessonName(null)).toBe('Lição de hoje')
  })

  it('marks only words that end the title', () => {
    const base = { streakStatus: 'normal' as const, hasPendingReviews: false, reviewDue: 0, nextAssignment: undefined, showBlitzCta: false, blitzBestScore: 0, incompleteBlitzQuestCount: 0 }
    for (const options of [base, { ...base, showBlitzCta: true }, { ...base, showBlitzCta: true, blitzBestScore: 90 }, { ...base, hasPendingReviews: true, reviewDue: 1 }, { ...base, streakStatus: 'risk' as const }]) {
      const { action } = resolvePrimaryHomeAction(options)
      expect(action.title.endsWith(action.mark as string)).toBe(true)
    }
  })
})
