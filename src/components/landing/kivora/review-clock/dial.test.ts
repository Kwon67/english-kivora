import { describe, expect, it } from 'vitest'
import { detent, dialAt, nearest, point, turnTo } from './dial'
import { dialAngle, dialShare, freshCard, GRADES, previewMinutes } from './model'

const stops = GRADES.map(grade => dialShare(previewMinutes(freshCard(), grade.grade)))

describe('review clock dial', () => {
  it('reads back the angle and radius of a point it drew', () => {
    for (const share of [0, 0.2, 0.5, 0.8, 1]) {
      const at = dialAt(...point(dialAngle(share), 35))
      expect(at.radius).toBeCloseTo(35, 5)
      expect(turnTo(share, at.angle)).toBeCloseTo(share, 5)
    }
  })

  it('never jumps from a year to a minute when the finger crosses the gap at the bottom', () => {
    expect(turnTo(0.98, dialAngle(0))).toBe(1)
    expect(turnTo(0.02, dialAngle(1))).toBe(0)
  })

  it('holds the hand on every answer and lets it go between them', () => {
    stops.forEach((stop, index) => {
      expect(nearest(stop, stops)).toBe(index)
      expect(detent(stop, stops)).toBeCloseTo(stop, 6)
      expect(Math.abs(detent(stop + 0.008, stops) - stop)).toBeLessThan(0.008)
    })
    expect(detent(0.4, stops)).toBe(0.4)
  })
})
