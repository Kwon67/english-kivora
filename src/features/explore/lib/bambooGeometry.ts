/** The stage of the bamboo on the home. Units are the svg's own; y grows down. */
export const STAGE = { top: 60, width: 440, height: 840 } as const
export const CULM_X = 206
export const GROUND_Y = 846
export const SEGMENTS = 6
export const SEGMENT_H = 108
export const CULM_H = SEGMENTS * SEGMENT_H
export const LABEL_X = 344

/** How much of the bend each segment takes, from the ground up. The foot is held by the earth, the top is free. Adds up to 1. */
export const BEND_SHARE = [0.08, 0.12, 0.15, 0.18, 0.22, 0.25] as const

/** A bamboo is as thick at the top as it is at the ground: one width for every joint of every bamboo on the site. */
export const CULM_W = 40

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
