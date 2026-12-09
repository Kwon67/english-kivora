import { NextRequest, NextResponse } from 'next/server'
import { beforeEach, expect, it, vi } from 'vitest'

const { security } = vi.hoisted(() => ({ security: vi.fn() }))
vi.mock('@/lib/supabase/proxy', () => ({ proxy: security }))

import { config, proxy } from './proxy'

const origin = 'https://kivora.example.test'

beforeEach(() => {
  vi.resetAllMocks()
  security.mockResolvedValue(NextResponse.redirect(new URL('/home', origin)))
})

it('runs on the landing, so a signed-in student can be sent to the home', () => {
  const pattern = new RegExp(`^${config.matcher[0]}$`)
  expect(pattern.test('/')).toBe(true)
  expect(pattern.test('/home')).toBe(true)
  expect(pattern.test('/_next/static/chunk.js')).toBe(false)
})

it('serves the landing to a visitor without touching the session', async () => {
  const response = await proxy(new NextRequest(`${origin}/`))
  expect(security).not.toHaveBeenCalled()
  expect(response.headers.get('location')).toBeNull()
})

it('checks the session on the landing when a Supabase session cookie is there', async () => {
  const request = new NextRequest(`${origin}/`, { headers: { cookie: 'sb-project-auth-token.0=chunk' } })
  const response = await proxy(request)
  expect(security).toHaveBeenCalledWith(request)
  expect(response.headers.get('location')).toBe(`${origin}/home`)
})
