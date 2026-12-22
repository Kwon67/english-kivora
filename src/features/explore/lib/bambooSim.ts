/**
 * What happens when the learner hits the bamboo, as plain numbers so it can be tested without a screen.
 *
 * The culm is one damped spring. Every hit pushes it the way it is already going, so hitting faster always swings it
 * wider, up to `BEND_MAX`. `effort` remembers how hard the learner has been hitting: the harder, the more leaves fall.
 */
export const BEND_MAX = 0.4

const OMEGA = 7.4
const DAMPING = 0.1

export type BambooSim = {
  /** How far the culm leans, in radians, and how fast. */
  bend: number
  bendV: number
  /** 0 calm, 1 the learner is going all in. */
  effort: number
  sinceHit: number
}

export function createBambooSim(): BambooSim {
  return { bend: 0, bendV: 0, effort: 0, sinceHit: 99 }
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** `side` is where the finger landed: -1 left of the culm, 1 right of it. */
export function hitBamboo(sim: BambooSim, side: -1 | 1) {
  const direction = Math.abs(sim.bendV) > 0.12 ? Math.sign(sim.bendV) : -side
  const room = 1 - Math.min(1, Math.abs(sim.bend) / BEND_MAX) * 0.75
  sim.bendV += direction * (0.95 + sim.effort * 0.75) * room
  sim.effort = Math.min(1, sim.effort + 0.17)
  sim.sinceHit = 0
}

function advance(sim: BambooSim, dt: number) {
  sim.sinceHit += dt
  sim.bendV += (-OMEGA * OMEGA * sim.bend - 2 * DAMPING * OMEGA * sim.bendV) * dt
  sim.bend = clamp(sim.bend + sim.bendV * dt, -BEND_MAX, BEND_MAX)
  sim.effort = Math.max(0, sim.effort - dt * (sim.sinceHit > 0.5 ? 0.42 : 0.2))
}

export function stepBamboo(sim: BambooSim, elapsed: number) {
  // Small fixed-size steps keep the spring stable when a frame is late.
  const steps = Math.max(1, Math.ceil(Math.min(elapsed, 0.1) / 0.0085))
  const dt = Math.min(elapsed, 0.1) / steps
  for (let step = 0; step < steps; step++) advance(sim, dt)
}

export function bambooIsStill(sim: BambooSim) {
  return sim.effort === 0 && Math.abs(sim.bend) < 0.0016 && Math.abs(sim.bendV) < 0.012
}

/** Puts every number back at rest without a jump the eye can see. */
export function settleBamboo(sim: BambooSim) {
  Object.assign(sim, { bend: 0, bendV: 0, effort: 0 })
}
