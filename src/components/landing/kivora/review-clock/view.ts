import { boxCorners, fitProjection, type Plan, type Plane, type Point3 } from './iso-kit'

/**
 * World layout of the review clock, in units of about one pixel of the real desk instrument:
 * x and y on the bench, z up. The viewer stands toward +x +y.
 */

export const WIDTH = 680
export const HEIGHT = 470
export const AZIMUTH = 38
export const ELEVATION = 36

export const BASE: Plan = { x: -125, y: -100, w: 250, d: 200, r: 12 }
export const PLATE_H = 12
export const FOOT_H = 5

/** Main dial: a puck on a pedestal ring, face up. */
export const DIAL: Plane = [-10, 4]
export const PED_R = 68
export const PED_H = 2.5
export const DIAL_R = 64
export const DIAL_TOP = 16
export const BEZEL_R = 61.6
export const TICK_R = 59
export const TRACK = [45.4, 49.6] as const

/** Ease gauge, a small second dial in front of the main one. */
export const EASE: Plane = [72, 66]
export const EASE_R = 17
export const EASE_TOP = 7

/** Four grade keys on a bed along the right-hand edge, De novo nearest the reader's left. */
export const BED: Plan = { x: 92, y: -86, w: 26, d: 118, r: 4 }
export const BED_TOP = 5
export const CAP_GAP = 2
export const CAP_H = 6
export const CAP_TRAVEL = 3.4
export const KEY_Y = [18, -10, -38, -66]
export const capPlan = (index: number): Plan => ({ x: 96, y: KEY_Y[index]! - 11, w: 18, d: 22, r: 3.2 })

/** Card holder at the back left: a slotted block between two guide posts. */
export const HOLDER: Plan = { x: -104, y: 26, w: 22, d: 58, r: 3 }
export const HOLDER_TOP = 11
export const SLOT: Plan = { x: -95.6, y: 30.6, w: 5.2, d: 48.8, r: 1.2 }
export const CARD: Plan = { x: -94.2, y: 32, w: 2.4, d: 46, r: 0.8 }
export const CARD_Z = 9
export const CARD_H = 34
export const CARD_DROP = 30
export const POSTS: Plane[] = [[-93, 29], [-93, 81]]
export const POST_TOP = 49

/** Today's queue tray, front left. */
export const TRAY: Plan = { x: -38, y: 74, w: 30, d: 18.5, r: 2.2 }

/** Due lamp beside the holder. */
export const LAMP: Plane = [-52, 84]

/** Peg counter along the back edge: one peg up per successful review in a row. */
export const PEG_PLATE: Plan = { x: -70, y: -92, w: 104, d: 13, r: 2 }
export const PEG_TOP = 1.4
export const pegAt = (index: number): Plane => [-62 + index * 12.5, -85.5]
export const PEG_H = 5
export const PEG_SINK = 4.6

/** Set knob behind the dial on the right. */
export const KNOB: Plane = [44, -68]

export const P = fitProjection(
  [...boxCorners(BASE, -PLATE_H - FOOT_H, 0), [POSTS[0]![0], POSTS[0]![1], POST_TOP + 4] as Point3, [POSTS[1]![0], POSTS[1]![1], POST_TOP + 4] as Point3],
  WIDTH,
  HEIGHT,
  { pad: 26, azimuth: AZIMUTH, elevation: ELEVATION },
)

const radians = (degrees: number) => (degrees * Math.PI) / 180
/** The viewer's "12 o'clock" on the bench (straight up the screen) and "3 o'clock" (straight right). */
export const UP: Plane = [-Math.cos(radians(AZIMUTH)), -Math.sin(radians(AZIMUTH))]
export const RIGHT: Plane = [Math.sin(radians(AZIMUTH)), -Math.cos(radians(AZIMUTH))]

/** A point on a face-up dial: angle 0 at the viewer's twelve o'clock, clockwise as seen. */
export const polar = ([cx, cy]: Plane, angle: number, radius: number, side = 0): Plane => {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const dir: Plane = [UP[0] * c + RIGHT[0] * s, UP[1] * c + RIGHT[1] * s]
  const perp: Plane = [RIGHT[0] * c - UP[0] * s, RIGHT[1] * c - UP[1] * s]
  return [cx + dir[0] * radius + perp[0] * side, cy + dir[1] * radius + perp[1] * side]
}
