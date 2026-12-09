import { describe, expect, it } from 'vitest'
import { pillKeyframes, spring } from './elastic'

describe('spring', () => {
  it('starts at rest, overshoots and settles at 1', () => {
    expect(spring(0, 0.42)).toBe(0)
    const samples = Array.from({ length: 60 }, (_, i) => spring(i / 100, 0.42))
    expect(Math.max(...samples)).toBeGreaterThan(1)
    expect(spring(0.8, 0.42)).toBeCloseTo(1, 2)
  })
})

describe('pillKeyframes', () => {
  const from = { left: 0, top: 0, width: 100, height: 40 }
  const to = { left: 120, top: 0, width: 80, height: 40 }

  it('starts on the old option and ends exactly on the new one', () => {
    const frames = pillKeyframes(from, to)
    expect(frames[0].transform).toBe('translate3d(-120.00px, 0.00px, 0) scale(1.2500, 1.0000)')
    expect(frames.at(-1)?.transform).toBe('translate3d(0.00px, 0.00px, 0) scale(1.0000, 1.0000)')
  })

  it('stretches wider than either option while it travels', () => {
    const widths = pillKeyframes(from, to).map((frame) => Number(/scale\(([\d.]+)/.exec(String(frame.transform))?.[1]))
    expect(Math.max(...widths)).toBeGreaterThan(from.width / to.width)
  })
})
