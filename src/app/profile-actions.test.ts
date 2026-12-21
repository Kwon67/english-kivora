import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getUser, updateUser, isRateLimited, revalidatePath } = vi.hoisted(() => ({
  getUser: vi.fn(), updateUser: vi.fn(), isRateLimited: vi.fn(), revalidatePath: vi.fn(),
}))
vi.mock('next/cache', () => ({ revalidatePath }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser, updateUser } }) }))
vi.mock('@/features/security/lib/security', () => ({ isRateLimited }))

import { saveLearnerProfileAction } from './profile-actions'

beforeEach(() => {
  vi.clearAllMocks()
  getUser.mockResolvedValue({ data: { user: { id: 'u1' } } })
  updateUser.mockResolvedValue({ error: null })
  isRateLimited.mockResolvedValue(false)
})

describe('saving the profile', () => {
  it('stores only the name and the character, on the signed-in account', async () => {
    const extra = { name: ' Ana ', character: 'tucano', role: 'admin', userId: 'u2' }
    expect(await saveLearnerProfileAction(extra)).toEqual({ ok: true, profile: { name: 'Ana', character: 'tucano' } })
    expect(updateUser).toHaveBeenCalledExactlyOnceWith({ data: { kivora_profile: { name: 'Ana', character: 'tucano' } } })
  })
  it('refuses a bad name or a picture that is not a Kivora character', async () => {
    expect(await saveLearnerProfileAction({ name: '<b>', character: 'panda' })).toMatchObject({ ok: false, field: 'name' })
    expect(await saveLearnerProfileAction({ name: 'Ana', character: 'https://x.y/z.png' })).toMatchObject({ ok: false })
    expect(await saveLearnerProfileAction(null as never)).toMatchObject({ ok: false })
    expect(updateUser).not.toHaveBeenCalled()
  })
  it('refuses without a session and when there are too many changes', async () => {
    getUser.mockResolvedValueOnce({ data: { user: null } })
    expect((await saveLearnerProfileAction({ name: 'Ana', character: 'panda' })).ok).toBe(false)
    isRateLimited.mockResolvedValueOnce(true)
    expect((await saveLearnerProfileAction({ name: 'Ana', character: 'panda' })).ok).toBe(false)
    expect(updateUser).not.toHaveBeenCalled()
  })
  it('reports a failed save', async () => {
    updateUser.mockResolvedValueOnce({ error: { code: 'x' } })
    expect((await saveLearnerProfileAction({ name: 'Ana', character: 'panda' })).ok).toBe(false)
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})
