import { expect, it } from 'vitest'
import { isInAppBrowser, parseGoogleNotice } from './googleNotice'

it('accepts only the endings the callback reports', () => {
  expect(parseGoogleNotice('cancelled')).toBe('cancelled')
  expect(parseGoogleNotice('failed')).toBe('failed')
  for (const value of ['off', 'toString', ['failed'], undefined]) expect(parseGoogleNotice(value)).toBeNull()
})

it('spots the browsers embedded in social apps, and leaves Safari and Chrome alone', () => {
  const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'
  const chrome = 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
  expect(isInAppBrowser(safari)).toBe(false)
  expect(isInAppBrowser(chrome)).toBe(false)
  expect(isInAppBrowser(safari + ' Instagram 410.0.0.28.71')).toBe(true)
  expect(isInAppBrowser(safari + ' [FBAN/FBIOS;FBAV/540.0]')).toBe(true)
})
