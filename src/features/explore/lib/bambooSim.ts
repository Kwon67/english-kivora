/**
 * What happens when the learner hits the bamboo, as plain numbers so it can be tested without a screen.
 *
 * The culm is one damped spring. Every hit pushes it the way it is already going, so hitting faster always swings it
 * wider. `effort` remembers how hard the learner has been hitting: it scares the panda, flings it out like a flag and,
 * near the top, makes its paw slip. Each slip covers a share of the distance left to `SLIDE_MAX`, so the panda always
 * comes close to falling and never does.
 */
export const BEND_MAX = 0.4
export const SLIDE_MAX = 150
export const SWING_MAX = 1.45
export const SWING_MIN = -0.16

const OMEGA = 7.4
const DAMPING = 0.1

export type BambooSim = {
  time: number
  bend: number
  bendV: number
  /** 0 calm, 1 the learner is going all in. */
  effort: number
  sinceHit: number
  /** `effort`, smoothed: how scared the panda looks. */
  fear: number
  /** How far the panda is flung out from the culm, in radians. */
  swing: number
  swingV: number
  /** How far it has slipped down, and where it is slipping to. */
  slide: number
  slideTo: number
  slideV: number
  slipWait: number
  slips: number
  climbing: boolean
}

export function createBambooSim(): BambooSim {
  return {
    time: 0, bend: 0, bendV: 0, effort: 0, sinceHit: 99, fear: 0, swing: 0, swingV: 0,
    slide: 0, slideTo: 0, slideV: 0, slipWait: 0, slips: 0, climbing: false,
  }
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const smooth = (from: number, to: number, value: number) => {
  const x = clamp((value - from) / (to - from), 0, 1)
  return x * x * (3 - 2 * x)
}

/** `side` is where the finger landed: -1 left of the culm, 1 right of it. */
export function hitBamboo(sim: BambooSim, side: -1 | 1) {
  const direction = Math.abs(sim.bendV) > 0.12 ? Math.sign(sim.bendV) : -side
  const room = 1 - Math.min(1, Math.abs(sim.bend) / BEND_MAX) * 0.75
  sim.bendV += direction * (0.95 + sim.effort * 0.75) * room
  sim.effort = Math.min(1, sim.effort + 0.14)
  sim.swingV += 1.1 + sim.effort * 2.6
  sim.sinceHit = 0
  sim.climbing = false
}

function advance(sim: BambooSim, dt: number) {
  sim.time += dt
  sim.sinceHit += dt

  const pull = -OMEGA * OMEGA * sim.bend - 2 * DAMPING * OMEGA * sim.bendV
  sim.bendV += pull * dt
  sim.bend = clamp(sim.bend + sim.bendV * dt, -BEND_MAX, BEND_MAX)

  sim.effort = Math.max(0, sim.effort - dt * (sim.sinceHit > 0.5 ? 0.42 : 0.24))
  sim.fear += (smooth(0.22, 0.92, sim.effort) - sim.fear) * (1 - Math.exp(-dt * 7))

  const flag = sim.fear * 1.08 + sim.fear * 0.2 * Math.sin(sim.time * 10.5)
  sim.swingV += (-90 * (sim.swing - flag) - 7.6 * sim.swingV - pull * 0.16) * dt
  sim.swing += sim.swingV * dt
  if (sim.swing > SWING_MAX || sim.swing < SWING_MIN) {
    sim.swing = clamp(sim.swing, SWING_MIN, SWING_MAX)
    sim.swingV *= -0.25
  }

  sim.slipWait -= dt
  if (sim.effort > 0.8 && sim.slipWait <= 0) {
    sim.slideTo += (SLIDE_MAX - sim.slideTo) * 0.36
    sim.slipWait = 1.15
    sim.slips += 1
  }
  if (sim.sinceHit > 1.1 && sim.fear < 0.08 && sim.slideTo > 0) {
    sim.climbing = true
    sim.slideTo = Math.max(0, sim.slideTo - dt * 46)
  } else if (sim.slideTo === 0 && sim.slide < 0.5) {
    sim.climbing = false
  }
  sim.slideV += (-260 * (sim.slide - sim.slideTo) - 26 * sim.slideV) * dt
  sim.slide = clamp(sim.slide + sim.slideV * dt, 0, SLIDE_MAX)
}

export function stepBamboo(sim: BambooSim, elapsed: number) {
  // Small fixed-size steps keep the springs stable when a frame is late.
  const steps = Math.max(1, Math.ceil(Math.min(elapsed, 0.1) / 0.0085))
  const dt = Math.min(elapsed, 0.1) / steps
  for (let step = 0; step < steps; step++) advance(sim, dt)
}

export function bambooIsStill(sim: BambooSim) {
  return sim.effort === 0 && sim.fear < 0.01 && sim.slide < 0.4 && sim.slideTo === 0
    && Math.abs(sim.bend) < 0.0016 && Math.abs(sim.bendV) < 0.012 && Math.abs(sim.swing) < 0.006 && Math.abs(sim.swingV) < 0.03
}

/** Puts every number back at rest without a jump the eye can see. */
export function settleBamboo(sim: BambooSim) {
  Object.assign(sim, { bend: 0, bendV: 0, effort: 0, fear: 0, swing: 0, swingV: 0, slide: 0, slideTo: 0, slideV: 0, slipWait: 0, climbing: false })
}
