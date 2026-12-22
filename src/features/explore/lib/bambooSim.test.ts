import { describe, expect, it } from 'vitest'
import { bambooIsStill, BEND_MAX, createBambooSim, hitBamboo, stepBamboo } from './bambooSim'

/** Hits the bamboo `rate` times a second for `seconds`, then waits for it to come to rest. */
function play(rate: number, seconds: number) {
  const sim = createBambooSim()
  let bend = 0
  let effort = 0
  let next = 0
  let restAfter = Infinity
  for (let time = 0; time < seconds + 30; time += 1 / 120) {
    if (time < seconds && time >= next) {
      hitBamboo(sim, next % 0.5 < 0.25 ? -1 : 1)
      next += 1 / rate
    }
    stepBamboo(sim, 1 / 120)
    bend = Math.max(bend, Math.abs(sim.bend))
    effort = Math.max(effort, sim.effort)
    if (time > seconds && bambooIsStill(sim)) {
      restAfter = time - seconds
      break
    }
  }
  return { bend, effort, restAfter }
}

describe('hitting the bamboo', () => {
  it('sways on a single tap', () => {
    const one = play(1, 0.5)
    expect(one.bend).toBeGreaterThan(0.05)
    expect(one.effort).toBeLessThan(0.2)
  })
  it('swings wider when the taps keep coming', () => {
    expect(play(5, 6).bend).toBeGreaterThan(play(1, 0.5).bend * 2)
  })
  it('never bends past its limit, however fast and long the tapping', () => {
    for (const rate of [2, 6, 15, 30]) expect(play(rate, 25).bend).toBeLessThanOrEqual(BEND_MAX)
  })
  it('always comes back to rest', () => {
    for (const rate of [1, 4, 12]) expect(play(rate, 10).restAfter).toBeLessThan(12)
  })
  it('survives a long stall between frames', () => {
    const sim = createBambooSim()
    for (let i = 0; i < 40; i++) { hitBamboo(sim, 1); stepBamboo(sim, 3) }
    expect(Number.isFinite(sim.bend) && Number.isFinite(sim.bendV)).toBe(true)
  })
})
