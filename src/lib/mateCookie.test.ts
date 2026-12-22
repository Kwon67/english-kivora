import { describe, expect, it } from 'vitest'
import { mateFromCookies, readMate } from './mateCookie'

describe('mateCookie', () => {
  it('finds the character among other cookies', () => {
    expect(mateFromCookies('theme=light; kivora-mate=onca; other=1')).toBe('onca')
  })

  it('falls back to the panda without a choice or with something unknown', () => {
    expect(mateFromCookies('')).toBe('panda')
    expect(readMate(undefined)).toBe('panda')
    expect(readMate('<script>')).toBe('panda')
  })
})
