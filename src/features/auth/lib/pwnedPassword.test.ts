import { createHash } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isPasswordPwned } from './pwnedPassword'

const password = 'correct horse battery staple'
const hash = createHash('sha1').update(password).digest('hex').toUpperCase()

function mockRange(body: string, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(body, { status }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

describe('isPasswordPwned', () => {
  it('sends only the first five characters of the SHA-1 hash', async () => {
    const fetchMock = mockRange('')
    await isPasswordPwned(password)
    const url = String(fetchMock.mock.calls[0][0])
    expect(url).toBe(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`)
    expect(url).not.toContain(hash.slice(5))
  })

  it('reports a match with a positive count as leaked', async () => {
    mockRange(`0000000000000000000000000000000000A:3\r\n${hash.slice(5)}:42\r\n`)
    expect(await isPasswordPwned(password)).toBe(true)
  })

  it('ignores padding rows with a zero count', async () => {
    mockRange(`${hash.slice(5)}:0\r\n`)
    expect(await isPasswordPwned(password)).toBe(false)
  })

  it('returns false when the suffix is absent', async () => {
    mockRange('0000000000000000000000000000000000A:3\r\n')
    expect(await isPasswordPwned(password)).toBe(false)
  })

  it('fails open on HTTP errors and network failures', async () => {
    mockRange('', 503)
    expect(await isPasswordPwned(password)).toBeNull()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    expect(await isPasswordPwned(password)).toBeNull()
  })
})
