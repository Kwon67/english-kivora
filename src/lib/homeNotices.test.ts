import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { consumeHomeNeedsResync, markHomeNeedsResync } from './homeNotices'

describe('home resync flag', () => {
  const entries = new Map<string, string>()

  beforeEach(() => {
    entries.clear()
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => entries.get(key) ?? null,
      setItem: (key: string, value: string) => { entries.set(key, value) },
      removeItem: (key: string) => { entries.delete(key) },
      clear: () => { entries.clear() },
    })
  })

  afterEach(() => {
    sessionStorage.clear()
    vi.unstubAllGlobals()
  })

  it('marca e consome uma vez', () => {
    expect(consumeHomeNeedsResync()).toBe(false)
    markHomeNeedsResync()
    expect(consumeHomeNeedsResync()).toBe(true)
    expect(consumeHomeNeedsResync()).toBe(false)
  })
})
