import { describe, expect, it } from 'vitest'
import { CULM_H, CULM_X, culmPoint, culmWidth, SEGMENT_H, SEGMENTS } from './bambooGeometry'
import { culmBand, culmHalf, leafShape, ringBand } from './bambooShapes'

const points = (path: string) => [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)])

describe('bamboo outlines', () => {
  it('stands perfectly upright at rest', () => {
    for (let along = 0; along <= CULM_H; along += 27) expect(culmPoint(along, 0).x).toBe(CULM_X)
  })

  it('mirrors every segment around the axis', () => {
    for (let index = 0; index < SEGMENTS; index++) {
      const outline = points(culmBand(index, -1, 1))
      const half = outline.length / 2
      for (let i = 0; i < half; i++) {
        const [left, y] = outline[i]
        const [right, sameY] = outline[outline.length - 1 - i]
        expect(left).toBe(-right)
        expect(y).toBe(sameY)
      }
    }
  })

  it('tapers without a step from one segment to the next', () => {
    for (let index = 0; index < SEGMENTS - 1; index++) {
      expect(Math.abs(culmHalf(index, SEGMENT_H) - culmHalf(index + 1, 0))).toBeLessThan(0.001)
      expect(culmWidth((index + 1) * SEGMENT_H)).toBeLessThan(culmWidth(index * SEGMENT_H))
    }
  })

  it('keeps each ring just wider than the culm it closes', () => {
    for (let index = 0; index < SEGMENTS; index++) {
      const half = culmHalf(index, SEGMENT_H)
      const widest = Math.max(...points(ringBand(half - 1, 0, 7.6)).map(([x]) => x)) + 3.8
      expect(widest).toBeGreaterThan(half)
      expect(widest).toBeLessThan(half + 4)
    }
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
