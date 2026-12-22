import { describe, expect, it } from 'vitest'
import { CULM_H, CULM_W, CULM_X, culmPoint, SEGMENT_H } from './bambooGeometry'
import { capBand, culmBand, culmHalf, leafShape, ringBand } from './bambooShapes'

const points = (path: string) => [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)])

describe('bamboo outlines', () => {
  it('stands perfectly upright at rest', () => {
    for (let along = 0; along <= CULM_H; along += 27) expect(culmPoint(along, 0).x).toBe(CULM_X)
  })

  it('mirrors every joint around the axis', () => {
    for (const joint of [SEGMENT_H, 76]) {
      const outline = points(culmBand(-1, 1, joint))
      const half = outline.length / 2
      for (let i = 0; i < half; i++) {
        const [left, y] = outline[i]
        const [right, sameY] = outline[outline.length - 1 - i]
        expect(left).toBe(-right)
        expect(y).toBe(sameY)
      }
    }
  })

  it('is as thick at the top as at the ground', () => {
    // Away from the nodes, where every joint swells by the same little, the culm has one width.
    for (const joint of [SEGMENT_H, 76]) {
      for (let y = 38; y <= joint - 38; y++) expect(2 * culmHalf(y, joint)).toBeCloseTo(CULM_W, 0)
      expect(culmHalf(0, joint)).toBeCloseTo(culmHalf(joint, joint), 6)
    }
    expect(culmHalf(0, 76)).toBeCloseTo(culmHalf(0, SEGMENT_H), 3)
  })

  it('stays that thick while it fills', () => {
    for (let top = 40; top < SEGMENT_H - 20; top += 7) {
      const outline = points(culmBand(-1, 1, SEGMENT_H, top)).filter(([, y]) => -y > 30)
      for (const [x] of outline.filter(([side]) => side !== 0)) expect(Math.abs(2 * x)).toBeCloseTo(CULM_W, 0)
    }
  })

  it('closes round, never wider or thinner than the culm below', () => {
    for (const height of [34, 74, 120]) {
      const outline = points(capBand(-1, 1, height)).filter(([, y]) => -y > 0 || y === 0)
      expect(Math.max(...outline.map(([x]) => x))).toBeCloseTo(culmHalf(0), 1)
      const shoulder = Math.min(...outline.map(([, y]) => y))
      for (const [x] of outline.filter(([, y]) => y === shoulder)) expect(Math.abs(2 * x)).toBeCloseTo(CULM_W, 1)
    }
  })

  it('keeps each ring just wider than the culm it closes', () => {
    const half = culmHalf(0)
    const widest = Math.max(...points(ringBand(half - 1, 0, 7.6)).map(([x]) => x)) + 3.8
    expect(widest).toBeGreaterThan(half)
    expect(widest).toBeLessThan(half + 4)
  })

  it('lets every leaf hang towards the ground, on both sides', () => {
    for (const degrees of [-60, -30, 0, 30, 180, 210, 240]) {
      const straight = points(leafShape(80, degrees, 0).full)
      const drooping = points(leafShape(80, degrees, 45).full)
      const tip = (path: number[][]) => path.reduce((far, point) => (Math.hypot(point[0], point[1]) > Math.hypot(far[0], far[1]) ? point : far))
      expect(tip(drooping)[1]).toBeGreaterThan(tip(straight)[1])
    }
  })
})
