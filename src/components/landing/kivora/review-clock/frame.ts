import { iso, pathOf, type Flat, type Plane } from './iso-kit'
import { DIAL, DIAL_TOP, EASE, EASE_TOP, P, polar, TRACK } from './view'

/**
 * Shapes the live clock rebuilds per frame. Kept apart from the static art so the client
 * ships only these few lines of geometry.
 */

const on = (points: Plane[], z: number): Flat[] => points.map(([x, y]) => iso([x, y, z], P))

/** Radius of the ring on the review hand: the part a finger grabs, and the lane the arrows run in. */
export const EYE_R = 35
export const EYE = 5.4

/** The review hand: a lancet broken by a ring, with a round counterweight, lying on the dial face. */
export function handPath(angle: number) {
  const z = DIAL_TOP + 0.5
  const blade = (outline: [number, number][]) => {
    const right = outline.map(([r, w]) => polar(DIAL, angle, r, w))
    const left = [...outline].reverse().map(([r, w]) => polar(DIAL, angle, r, -w))
    return pathOf(on([...right, ...left], z), true)
  }
  const round = (radius: number, size: number, turn: 1 | -1) => pathOf(on(Array.from({ length: 28 }, (_, step) => {
    const a = (turn * step / 28) * Math.PI * 2
    return polar(DIAL, angle, radius + Math.cos(a) * size, Math.sin(a) * size)
  }), z), true)
  return blade(LANCE) + blade(TIP) + round(-10.6, 2.5, 1) + round(EYE_R, EYE, 1) + round(EYE_R, EYE - 1.4, -1)
}
/** Half-widths along the hand, before and after the ring. */
export const LANCE: [number, number][] = [[-8.5, 1.2], [-2, 1.7], [8, 1.35], [EYE_R - EYE + 0.4, 0.95]]
export const TIP: [number, number][] = [[EYE_R + EYE - 0.4, 0.85], [50, 0.55], [56.5, 0]]

/** The "now" hand: elapsed time since the last answer, on the same log scale. */
export function nowPath(angle: number) {
  return pathOf(on([polar(DIAL, angle, -7), polar(DIAL, angle, 47.5)], DIAL_TOP + 0.35))
}

export const nowTip = (angle: number): Flat => iso([...polar(DIAL, angle, 47.5), DIAL_TOP + 0.35] as [number, number, number], P)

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
