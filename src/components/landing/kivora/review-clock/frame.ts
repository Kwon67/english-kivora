import { iso, pathOf, type Flat, type Plane } from './iso-kit'
import { DIAL, DIAL_TOP, EASE, EASE_TOP, P, polar, TRACK } from './view'

/**
 * Shapes the live clock rebuilds per frame. Kept apart from the static art so the client
 * ships only these few lines of geometry.
 */

const on = (points: Plane[], z: number): Flat[] => points.map(([x, y]) => iso([x, y, z], P))

/** The review hand: a lancet with a round counterweight, lying on the dial face. */
export function handPath(angle: number) {
  const z = DIAL_TOP + 0.5
  const outline: [number, number][] = [[-8.5, 1.2], [-2, 1.7], [8, 1.35], [50, 0.62], [56.5, 0]]
  const right = outline.map(([r, w]) => polar(DIAL, angle, r, w))
  const left = [...outline].reverse().slice(1).map(([r, w]) => polar(DIAL, angle, r, -w))
  const weight = Array.from({ length: 20 }, (_, step) => {
    const a = (step / 20) * Math.PI * 2
    const [x, y] = polar(DIAL, angle, -10.6)
    const [ux, uy] = polar([0, 0], angle, 1)
    const [px, py] = polar([0, 0], angle, 0, 1)
    return [x + (ux * Math.cos(a) + px * Math.sin(a)) * 2.5, y + (uy * Math.cos(a) + py * Math.sin(a)) * 2.5] as Plane
  })
  return pathOf(on([...right, ...left], z), true) + pathOf(on(weight, z), true)
}

/** The "now" hand: elapsed time since the last answer, on the same log scale. */
export function nowPath(angle: number) {
  return pathOf(on([polar(DIAL, angle, -7), polar(DIAL, angle, 47.5)], DIAL_TOP + 0.35))
}

export const nowTip = (angle: number): Flat => iso([...polar(DIAL, angle, 47.5), DIAL_TOP + 0.35] as [number, number, number], P)

/** Where the next answer would send the card, shown while a key is hovered or focused. */
export function ghostPath(angle: number) {
  return pathOf(on([polar(DIAL, angle, 16), polar(DIAL, angle, 56)], DIAL_TOP + 0.3))
}

/** Lime band on the track between now and the moment the card comes back. Empty when due. */
export function countdownPath(from: number, to: number) {
  if (to - from < 0.004) return ''
  const steps = Math.max(2, Math.ceil(((to - from) / Math.PI) * 48))
  const outer: Plane[] = []
  const inner: Plane[] = []
  for (let step = 0; step <= steps; step++) {
    const angle = from + ((to - from) * step) / steps
    outer.push(polar(DIAL, angle, TRACK[1] - 0.5))
    inner.push(polar(DIAL, angle, TRACK[0] + 0.5))
  }
  return pathOf(on([...outer, ...inner.reverse()], DIAL_TOP + 0.2), true)
}

/** Needle of the ease gauge. */
export function easeNeedle(angle: number) {
  return pathOf(on([polar(EASE, angle, -3.6), polar(EASE, angle, 13.2)], EASE_TOP + 0.3))
}
