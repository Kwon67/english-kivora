import { describe, expect, it } from 'vitest'
import { noticeTop } from './noticePlacement'

const box = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 390 })

describe('noticeTop', () => {
  it('opens right under the bar when nothing is in the way', () => {
    expect(noticeTop({ from: 90, height: 60, limit: 300, controls: [box(400, 450)] })).toBe(90)
  })

  it('steps down past the controls it would cover', () => {
    expect(noticeTop({ from: 90, height: 60, limit: 300, controls: [box(100, 140), box(160, 200)] })).toBe(210)
  })

  it('stays under the bar when there is no free place near the top', () => {
    expect(noticeTop({ from: 90, height: 60, limit: 200, controls: [box(100, 180), box(200, 280)] })).toBe(90)
  })
})
