import { beforeEach, describe, expect, it, vi } from 'vitest'

// The Pro features called straight from a member's browser, the way someone in DevTools would.
const mocks = vi.hoisted(() => ({
  getProAccess: vi.fn(),
  groq: vi.fn(),
  getSecurityBlock: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/config', () => ({ supabaseUrl: 'https://example.test', supabaseAnonKey: 'test' }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'member-1', user_metadata: {} } } }) } }),
  createAdminClient: vi.fn(() => null),
}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('@/features/billing/lib/proGate', () => ({
  getProAccess: mocks.getProAccess,
  PRO_REQUIRED_ERROR: 'Recurso exclusivo do Kivora Pro.',
}))
vi.mock('@/features/ai/lib/groq', () => ({ AI_MODELS: { blitz: 'm', tutor: 'm' }, createGroqChatCompletion: mocks.groq }))
vi.mock('@/features/security/lib/security', async importOriginal => ({
  ...(await importOriginal<typeof import('@/features/security/lib/security')>()),
  getSecurityBlock: mocks.getSecurityBlock,
}))

import { generateBlitzAiPack, generateTutorResponse, getBlitzAiRateStatus, saveBlitzAiPack } from './actions'

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getProAccess.mockResolvedValue({ pro: false, via: null })
  mocks.getSecurityBlock.mockResolvedValue({ blocked: false })
})

describe('Pro features for a member without Pro', () => {
  it('refuses the tutor without calling the AI', async () => {
    const result = await generateTutorResponse([{ role: 'user', content: 'Hi!' }], 'coffee-shop')
    expect(result).toMatchObject({ error: 'Recurso exclusivo do Kivora Pro.' })
    expect(mocks.groq).not.toHaveBeenCalled()
  })

  it('refuses to generate an AI Blitz pack', async () => {
    expect(await generateBlitzAiPack(32)).toEqual({ cards: [], pack: null, error: 'Recurso exclusivo do Kivora Pro.' })
    expect(mocks.groq).not.toHaveBeenCalled()
  })

  it('refuses to save an AI Blitz pack', async () => {
    const pack = { name: 'Blitz IA A1', description: 'x', level: 'A1', cards: [{ en: 'Hello there', pt: 'Olá' }, { en: 'Good morning', pt: 'Bom dia' }] }
    expect(await saveBlitzAiPack(pack as never)).toEqual({ success: false, error: 'Recurso exclusivo do Kivora Pro.' })
  })

  it('reports no AI Blitz quota', async () => {
    expect(await getBlitzAiRateStatus()).toEqual({ limited: false, retryAfterSeconds: 0 })
  })

  it('lets a Pro member reach the tutor', async () => {
    mocks.getProAccess.mockResolvedValue({ pro: true, via: 'subscription' })
    const result = await generateTutorResponse([{ role: 'user', content: 'Hi!' }], 'coffee-shop')
    expect(result).not.toMatchObject({ error: 'Recurso exclusivo do Kivora Pro.' })
  })
})
