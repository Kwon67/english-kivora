import { describe, expect, it } from 'vitest'
import { culmPoint, GROUND_Y, PANDA_REST } from './bambooGeometry'
import { bambooIsStill, BEND_MAX, createBambooSim, hitBamboo, SLIDE_MAX, stepBamboo, SWING_MAX, SWING_MIN } from './bambooSim'

/** Hits the bamboo `rate` times a second for `seconds`, then waits for it to come to rest. */
function play(rate: number, seconds: number) {
  const sim = createBambooSim()
  const seen = { bend: 0, slide: 0, swing: 0, lowest: 0, fear: 0 }
  let next = 0
  let restAfter = Infinity
  for (let time = 0; time < seconds + 30; time += 1 / 120) {
    if (time < seconds && time >= next) {
      hitBamboo(sim, next % 0.5 < 0.25 ? -1 : 1)
      next += 1 / rate
    }
    stepBamboo(sim, 1 / 120)
    const panda = culmPoint(PANDA_REST - sim.slide, sim.bend)
    seen.bend = Math.max(seen.bend, Math.abs(sim.bend))
    seen.slide = Math.max(seen.slide, sim.slide)
    seen.swing = Math.max(seen.swing, sim.swing)
    seen.lowest = Math.max(seen.lowest, panda.y)
    seen.fear = Math.max(seen.fear, sim.fear)
    if (time > seconds && bambooIsStill(sim)) {
      restAfter = time - seconds
      break
    }
  }
  return { ...seen, restAfter }
}

describe('hitting the bamboo', () => {
  it('sways on a single tap without scaring the panda', () => {
    const one = play(1, 0.5)
    expect(one.bend).toBeGreaterThan(0.05)
    expect(one.fear).toBeLessThan(0.05)
    expect(one.slide).toBe(0)
  })
  it('nearly drops the panda when the taps keep coming', () => {
    const many = play(5, 6)
    expect(many.fear).toBeGreaterThan(0.9)
    expect(many.slide).toBeGreaterThan(SLIDE_MAX * 0.6)
  })
  it('never lets it fall, however fast and long the tapping', () => {
    for (const rate of [2, 6, 15, 30]) {
      const run = play(rate, 25)
      expect(run.slide).toBeLessThanOrEqual(SLIDE_MAX)
      expect(run.bend).toBeLessThanOrEqual(BEND_MAX)
      expect(run.swing).toBeLessThanOrEqual(SWING_MAX)
      expect(run.lowest).toBeLessThan(GROUND_Y - 150)
    }
  })
  it('always comes back to rest', () => {
    for (const rate of [1, 4, 12]) expect(play(rate, 10).restAfter).toBeLessThan(12)
  })
  it('survives a long stall between frames', () => {
    const sim = createBambooSim()
    for (let i = 0; i < 40; i++) { hitBamboo(sim, 1); stepBamboo(sim, 3) }
    expect(Number.isFinite(sim.bend) && Number.isFinite(sim.swing) && sim.swing >= SWING_MIN).toBe(true)
  })
})
