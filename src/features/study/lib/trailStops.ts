import type { LearningPath, PathNodeState } from './learningPath'

export type TrailStop = { key: string; name: string; state: PathNodeState | 'exam'; note: string; href: string | null; packId?: string; started?: boolean }
export type Trail = { stops: TrailStop[]; reached: number; before: number; after: number }

const SHOWN = 6

/**
 * The stretch of the current level that fits in one drawing: a couple of finished lessons, the next one, what comes right
 * after, and always the level exam at the end. `before` and `after` say how many lessons were left out on each side.
 */
export function trailStops(path: LearningPath): Trail | null {
  const unit = path.units.find((item) => item.level === path.currentLevel)
  if (!unit || unit.nodes.length === 0) return null
  const next = unit.nodes.findIndex((node) => node.state !== 'done')
  const at = next === -1 ? unit.nodes.length : next
  const start = Math.max(0, Math.min(at - 2, unit.nodes.length - SHOWN))
  const visible = unit.nodes.slice(start, start + SHOWN)
  const stops: TrailStop[] = visible.map((node) => ({
    key: node.key,
    name: node.packName,
    state: node.state,
    note: node.state === 'done' ? 'Lição concluída' : node.state === 'current' ? (node.started ? 'Em andamento' : 'Sua próxima lição') : 'Mais à frente',
    href: node.state !== 'done' && node.playAssignmentId ? `/play/${node.playAssignmentId}` : null,
    packId: node.packId,
    started: node.started,
  }))
  const { remainingPacks, status } = unit.exam
  stops.push({
    key: 'exam',
    name: `Prova final do ${unit.level}`,
    state: 'exam',
    note: status === 'passed' ? 'Prova aprovada' : status === 'ready' ? 'Liberada para você' : `Libera ao concluir ${remainingPacks === 1 ? 'a última lição' : `mais ${remainingPacks} lições`}`,
    href: status === 'ready' ? `/exam/${unit.level}` : null,
  })
  return { stops, reached: at - start, before: start, after: unit.nodes.length - (start + visible.length) }
}

export type TrailPoint = { x: number; y: number }

/** Points of a gentle wave, left to right, inside a box of the given size. */
export function trailPoints(count: number, width: number, height: number, margin: number): TrailPoint[] {
  const amplitude = height / 2 - margin
  return Array.from({ length: count }, (_, index) => ({
    x: Math.round((margin + (index * (width - margin * 2)) / Math.max(1, count - 1)) * 10) / 10,
    y: Math.round((height / 2 + Math.sin(index * 1.25 + 0.7) * amplitude) * 10) / 10,
  }))
}

/** A smooth line through the points, level at each one. */
export function trailLine(points: TrailPoint[]): string {
  return points.map((point, index) => {
    if (index === 0) return `M${point.x} ${point.y}`
    const from = points[index - 1]
    const middle = Math.round(((from.x + point.x) / 2) * 10) / 10
    return `C${middle} ${from.y} ${middle} ${point.y} ${point.x} ${point.y}`
  }).join(' ')
}
