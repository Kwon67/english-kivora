import { describe, expect, it } from 'vitest'
import { stagger } from './stagger'

describe('stagger', () => {
  it('defaults to a CSS cascade on mount with no inline style', () => {
    expect(stagger()).toEqual({ 'data-stagger': 'mount' })
  })

  it('passes variant and timings as data attribute and custom properties', () => {
    expect(stagger({ mode: 'view', variant: 'pop', step: 45, delay: 120, max: 6, duration: 420 })).toEqual({
      'data-stagger': 'view',
      'data-stagger-variant': 'pop',
      style: { '--stagger-step': '45ms', '--stagger-delay': '120ms', '--stagger-max': 6, '--stagger-duration': '420ms' },
    })
  })
})
