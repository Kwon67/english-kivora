import { describe, expect, it } from 'vitest'
import { unfoldRange } from './unfold'

describe('unfoldRange', () => {
  it('unrolls a block that fits on the screen from end to end, and back', () => {
    expect(unfoldRange({ open: true, inner: 200, travel: 200 })).toEqual({ start: 200, end: 0 })
    expect(unfoldRange({ open: false, inner: 200, travel: 200 })).toEqual({ start: 0, end: 200 })
  })

  it('only travels as far as the screen goes on a very tall block', () => {
    const opening = unfoldRange({ open: true, inner: 5000, travel: 600 })
    expect(opening.start - opening.end).toBe(600)
    const closing = unfoldRange({ open: false, inner: 5000, travel: 600 })
    expect(closing.end - closing.start).toBe(600)
  })

  it('turns around from where it is on a second tap', () => {
    expect(unfoldRange({ open: false, inner: 200, travel: 200, from: 80 })).toEqual({ start: 80, end: 200 })
    expect(unfoldRange({ open: true, inner: 200, travel: 200, from: 150 })).toEqual({ start: 150, end: 0 })
  })
})
