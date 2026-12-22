import { readFile } from 'node:fs/promises'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { WELCOME_TEXT } from './audioRoles'
import { readPublishedAudio } from './publishedAudio.server'
import { staticAudioUrl } from './staticAudio'

const path = staticAudioUrl(WELCOME_TEXT, 'lauren')!
const mp3 = (body: BodyInit) => new Response(body, { headers: { 'content-type': 'audio/mpeg' } })
/** Vercel answers for the generated address with a redirect to its login, which `redirect: 'error'` turns into a failure. */
const loginWall = () => Promise.reject(new TypeError('fetch failed'))

beforeEach(() => {
  vi.stubEnv('VERCEL', '1')
  vi.stubEnv('VERCEL_URL', 'kivora-abc123.vercel.app')
  vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'kivora.example')
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', '')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('reads the recording from the public domain when the deployment address is behind a login', async () => {
  const audio = await readFile('public' + path)
  const get = vi.fn((url: URL) => (url.host === 'kivora.example' ? Promise.resolve(mp3(new Uint8Array(audio))) : loginWall()))
  vi.stubGlobal('fetch', get)
  expect(await readPublishedAudio(WELCOME_TEXT, 'lauren')).toEqual(audio)
  expect(get.mock.calls.map(([url]) => url.href)).toEqual(['https://kivora.example' + path])
})

it('uses the configured site address first and does not ask the same address twice', async () => {
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://kivora.example/')
  const get = vi.fn(loginWall)
  vi.stubGlobal('fetch', get)
  expect(await readPublishedAudio(WELCOME_TEXT, 'lauren')).toBeNull()
  expect(get.mock.calls.map(([url]: unknown[]) => String(url))).toEqual([
    'https://kivora.example' + path,
    'https://kivora-abc123.vercel.app' + path,
  ])
})

it('falls back to the deployment for a recording the public site does not have yet', async () => {
  const audio = await readFile('public' + path)
  vi.stubGlobal('fetch', vi.fn(async (url: URL) =>
    url.host === 'kivora.example' ? new Response('Not found', { status: 404 }) : mp3(new Uint8Array(audio))))
  expect(await readPublishedAudio(WELCOME_TEXT, 'lauren')).toEqual(audio)
})

it('never plays bytes that do not match the published recording', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => mp3('ID3 something else')))
  expect(await readPublishedAudio(WELCOME_TEXT, 'lauren')).toBeNull()
})
