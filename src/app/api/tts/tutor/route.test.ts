import { beforeEach, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('@/features/security/lib/security', () => ({
  consumeRateLimit: vi.fn().mockResolvedValue({allowed:true,source:'persistent'}),
}))
vi.mock('@/features/billing/lib/proGate', () => ({ getProAccess: vi.fn() }))
vi.mock('@/lib/tts', async (orig) => ({
  ...(await orig<typeof import('@/lib/tts')>()),
  getTtsProviderConfig: () => ({ provider:'edge' }),
  synthesizeSpeechToBuffer: vi.fn(),
}))
import { createClient } from '@/lib/supabase/server'
import { synthesizeSpeechToBuffer } from '@/lib/tts'
import { getProAccess } from '@/features/billing/lib/proGate'
import { POST } from './route'

const req = (text = 'A reply.', scenario = 'coffee-shop') =>
  new Request('http://localhost/api/tts/tutor', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text, scenario }),
  })
const account = (id: string | null) =>
  vi.mocked(createClient).mockResolvedValue({
    auth: { getUser: async () => ({ data: { user: id ? { id } : null } }) },
  } as unknown as Awaited<ReturnType<typeof createClient>>)
beforeEach(() => {
  vi.clearAllMocks()
  account('alice')
  vi.mocked(getProAccess).mockResolvedValue({ pro: true, via: 'subscription' })
})
it('refuses the tutor voice to members without Pro, before any synthesis', async () => {
  vi.mocked(getProAccess).mockResolvedValue({ pro: false, via: null })
  expect((await POST(req())).status).toBe(403)
  expect(synthesizeSpeechToBuffer).not.toHaveBeenCalled()
})
it('rejects anonymous requests and unknown scenarios before synthesis', async () => {
  account(null)
  expect((await POST(req())).status).toBe(401)
  account('alice')
  expect((await POST(req('Hello', 'invalid'))).status).toBe(400)
  expect(synthesizeSpeechToBuffer).not.toHaveBeenCalled()
})
it('speaks a new reply with the free Microsoft voice', async () => {
  vi.mocked(synthesizeSpeechToBuffer).mockResolvedValue(Buffer.from('free'))
  const r = await POST(req())
  expect(await r.text()).toBe('free')
  expect(synthesizeSpeechToBuffer).toHaveBeenCalledWith('A reply.', 'lauren', expect.any(AbortSignal))
})

it('blocks a dynamic free reply when the learner has used the daily allowance', async () => {
  const {consumeRateLimit}=await import('@/features/security/lib/security')
  vi.mocked(consumeRateLimit).mockResolvedValueOnce({allowed:false,source:'persistent',requestCount:201,retryAfterSeconds:90})
  expect((await POST(req())).status).toBe(503)
  expect(consumeRateLimit).toHaveBeenCalledWith('tutor_free_voice','alice',200,86400)
  expect(synthesizeSpeechToBuffer).not.toHaveBeenCalled()
})

it('reads a reply too long for one synthesis up to its last whole sentence that fits', async () => {
  vi.mocked(synthesizeSpeechToBuffer).mockResolvedValue(Buffer.from('free'))
  const sentence = 'That sounds like a lovely plan for the weekend. '
  expect((await POST(req(sentence.repeat(30)))).status).toBe(200)
  const spoken = vi.mocked(synthesizeSpeechToBuffer).mock.calls[0][0]
  expect(spoken.length).toBeLessThanOrEqual(800)
  expect(spoken.endsWith('weekend.')).toBe(true)
})
