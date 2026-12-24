import { describe, expect, it } from 'vitest'
import type { LearningPath, PathNode } from './learningPath'
import { trailLine, trailPoints, trailStops } from './trailStops'

function path(total: number, done: number): LearningPath {
  const nodes = Array.from({ length: total }, (_, index) => ({
    key: `n${index}`, packId: `p${index}`, packName: `Lição ${index}`, packDescription: null, category: null, level: 'A1',
    state: index < done ? 'done' : index === done ? 'current' : 'open', playAssignmentId: index === done ? 'a1' : null, timesCompleted: 0, lastStudiedDate: null,
  })) as PathNode[]
  const exam = { status: done === total ? 'ready' : 'skip', score: null, total: null, remainingPacks: total - done } as const
  return { units: [{ level: 'A1', label: 'Iniciante', status: 'current', nodes, doneCount: done, containsCurrent: true, exam }], current: nodes[done] ?? null, currentLevel: 'A1', nextLevel: 'A2', doneCount: done, totalCount: total }
}

describe('trailStops', () => {
  it('starts at the first lesson for a new learner', () => {
    const trail = trailStops(path(44, 0))!
    expect(trail.stops).toHaveLength(7)
    expect(trail).toMatchObject({ reached: 0, before: 0, after: 38 })
    expect(trail.stops[0]).toMatchObject({ state: 'current', href: '/play/a1' })
    expect(trail.stops[6]).toMatchObject({ state: 'exam', href: null, note: 'Libera ao concluir mais 44 lições' })
  })

  it('keeps two finished lessons behind the next one', () => {
    const trail = trailStops(path(44, 20))!
    expect(trail.stops.map((stop) => stop.state)).toEqual(['done', 'done', 'current', 'open', 'open', 'open', 'exam'])
    expect(trail).toMatchObject({ reached: 2, before: 18, after: 20 })
  })

  it('reaches the exam when every lesson is done', () => {
    const trail = trailStops(path(8, 8))!
    expect(trail.stops.slice(0, 6).every((stop) => stop.state === 'done')).toBe(true)
    expect(trail).toMatchObject({ reached: 6, after: 0 })
    expect(trail.stops[6]).toMatchObject({ href: '/exam/A1', note: 'Liberada para você' })
  })

  it('only says a lesson is under way when it was really opened', () => {
    const fresh = path(8, 1)
    expect(trailStops(fresh)!.stops[1]).toMatchObject({ note: 'Sua próxima lição', packId: 'p1' })
    fresh.units[0].nodes[1].started = true
    expect(trailStops(fresh)!.stops[1]).toMatchObject({ note: 'Em andamento', started: true })
  })

  it('has nothing to draw without lessons', () => {
    expect(trailStops(path(0, 0))).toBeNull()
  })

  it('draws a line through every point, inside the box', () => {
    const points = trailPoints(7, 340, 150, 26)
    expect(points[0].x).toBe(26)
    expect(points[6].x).toBe(314)
    expect(points.every((point) => point.y >= 26 && point.y <= 124)).toBe(true)
    expect(trailLine(points).match(/C/g)).toHaveLength(6)
  })
})
