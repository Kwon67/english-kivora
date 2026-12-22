/** The stage of the bamboo on the home. Units are the svg's own; y grows down. */
export const STAGE = { width: 440, height: 900 } as const
export const CULM_X = 206
export const GROUND_Y = 846
export const SEGMENTS = 6
export const SEGMENT_H = 108
export const CULM_H = SEGMENTS * SEGMENT_H
export const LABEL_X = 344

/** How much of the bend each segment takes, from the ground up. A culm bends more where it is thin. Adds up to 1. */
export const BEND_SHARE = [0.08, 0.12, 0.15, 0.18, 0.22, 0.25] as const

/** Where the panda holds on, measured along the culm from the ground. */
export const PANDA_REST = SEGMENT_H * 3.7
export const PANDA_START = 78

/** The culm is one straight, even taper from the ground to the last node, so no segment steps in or out. */
const FOOT_W = 46
const TOP_W = 28
export const culmWidth = (along: number) => FOOT_W - (FOOT_W - TOP_W) * (along / CULM_H)

export type CulmPoint = { x: number; y: number; angle: number }

/** The point `along` units up the culm when the whole of it is bent by `bend` radians. */
export function culmPoint(along: number, bend: number): CulmPoint {
  let x = CULM_X
  let y = GROUND_Y
  let angle = 0
  let left = Math.max(0, along)
  for (let index = 0; index < SEGMENTS; index++) {
    angle += bend * BEND_SHARE[index]
    const run = index === SEGMENTS - 1 ? left : Math.min(left, SEGMENT_H)
    x += Math.sin(angle) * run
    y -= Math.cos(angle) * run
    left -= run
    if (left <= 0) break
  }
  return { x, y, angle }
}
