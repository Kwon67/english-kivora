import { describe, expect, it } from 'vitest'
import { adminWhen } from './adminWhen'

// 22:30 in São Paulo is already the next day in UTC.
const now = new Date('2026-12-23T01:30:00Z')

describe('adminWhen', () => {
  it('names today and yesterday in São Paulo time', () => {
    expect(adminWhen('2026-12-22T17:20:00Z', now)).toBe('hoje, 14:20')
    expect(adminWhen('2026-12-22T02:51:00Z', now)).toBe('ontem, 23:51')
  })
  it('gives the day, and the year only when it is another one', () => {
    expect(adminWhen('2026-12-02T15:00:00Z', now)).toBe('2 de dez')
    expect(adminWhen('2025-11-08T15:00:00Z', now)).toBe('8 de nov de 2025')
  })
})
