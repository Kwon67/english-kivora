import { NextRequest, NextResponse } from 'next/server'
import { beforeEach, expect, it, vi } from 'vitest'

const { updateSession, getSecurityBlock } = vi.hoisted(() => ({ updateSession: vi.fn(), getSecurityBlock: vi.fn() }))
vi.mock('./session', () => ({ updateSession }))
vi.mock('./server', () => ({ createAdminClient: () => null }))
vi.mock('@/features/security/lib/security', async importOriginal => ({
  ...(await importOriginal<typeof import('@/features/security/lib/security')>()),
  getSecurityBlock,
  recordSecurityEvent: vi.fn(),
  consumeRateLimit: vi.fn(async () => ({ allowed: true, requestCount: 1, retryAfterSeconds: 0, source: 'memory' })),
}))

import { proxy } from './proxy'

const origin = 'https://kivora.example.test'
const request = (path: string) => new NextRequest(origin + path, { headers: { 'x-forwarded-for': '203.0.113.10' } })

beforeEach(() => {
  vi.clearAllMocks()
  getSecurityBlock.mockResolvedValue({ blocked: false, retryAfterSeconds: 0, reason: null })
  updateSession.mockImplementation(async () => NextResponse.next())
})

it('starts the session check without waiting for the block lookup', async () => {
  let release: (value: unknown) => void = () => {}
  getSecurityBlock.mockReturnValue(new Promise(resolve => { release = resolve }))
  const answer = proxy(request('/home'))
  expect(updateSession).toHaveBeenCalledOnce()
  release({ blocked: false, retryAfterSeconds: 0, reason: null })
  expect((await answer).headers.get('x-middleware-next')).toBe('1')
})

it('still refuses a blocked address, and keeps a session cookie rotated meanwhile', async () => {
  getSecurityBlock.mockResolvedValue({ blocked: true, retryAfterSeconds: 30, reason: 'test' })
  updateSession.mockImplementation(async () => {
    const response = NextResponse.next()
    response.cookies.set('sb-local-auth-token', 'rotated')
    return response
  })
  const response = await proxy(request('/home'))
  expect(response.status).toBe(429)
  expect(response.headers.get('retry-after')).toBe('30')
  expect(response.cookies.get('sb-local-auth-token')?.value).toBe('rotated')
})

it('refuses a blocked address even when the session check fails', async () => {
  getSecurityBlock.mockResolvedValue({ blocked: true, retryAfterSeconds: 30, reason: 'test' })
  updateSession.mockRejectedValue(new Error('auth unavailable'))
  expect((await proxy(request('/home'))).status).toBe(429)
})

it('never starts a session check for a probe', async () => {
  expect((await proxy(request('/.env'))).status).toBe(404)
  expect(updateSession).not.toHaveBeenCalled()
})
