import { expect, it } from 'vitest'
import { audioResponse } from './audioResponse'

const audio = Uint8Array.from({ length: 10 }, (_, index) => index)
const ask = (range?: string) =>
  audioResponse(new Request('http://localhost/a', { headers: range ? { range } : {} }), audio, 'private')
const bytes = async (response: Response) => Array.from(new Uint8Array(await response.arrayBuffer()))

it('sends the whole file when no range is asked for', async () => {
  const response = ask()
  expect(response.status).toBe(200)
  expect(response.headers.get('accept-ranges')).toBe('bytes')
  expect(await bytes(response)).toHaveLength(10)
})

it('answers the ranges Safari asks for', async () => {
  const probe = ask('bytes=0-1')
  expect(probe.status).toBe(206)
  expect(probe.headers.get('content-range')).toBe('bytes 0-1/10')
  expect(await bytes(probe)).toEqual([0, 1])
  expect(await bytes(ask('bytes=4-'))).toEqual([4, 5, 6, 7, 8, 9])
  expect(await bytes(ask('bytes=-3'))).toEqual([7, 8, 9])
  expect(await bytes(ask('bytes=8-99'))).toEqual([8, 9])
})

it('refuses a range beyond the file and ignores one it cannot read', async () => {
  expect(ask('bytes=20-').status).toBe(416)
  expect(ask('items=0-1').status).toBe(200)
})
