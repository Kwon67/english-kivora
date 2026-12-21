'use server'

import { revalidatePath } from 'next/cache'
import { isKivoraCharacterId } from '@/features/profile/characters/characters'
import { normalizeProfileName, PROFILE_METADATA_KEY, PROFILE_NAME_MAX, type LearnerProfile } from '@/features/profile/lib/learnerProfile'
import { isRateLimited } from '@/features/security/lib/security'
import { createClient } from '@/lib/supabase/server'

export type SaveProfileResult =
  | { ok: true; profile: LearnerProfile }
  | { ok: false; error: string; field?: 'name' }

/** Saves the signed-in learner's own name and character. There is no user id to pass: it can only be theirs. */
export async function saveLearnerProfileAction(input: { name: string; character: string }): Promise<SaveProfileResult> {
  const name = normalizeProfileName(input?.name)
  if (!name) {
    return { ok: false, field: 'name', error: `Use de 1 a ${PROFILE_NAME_MAX} letras ou números no nome.` }
  }
  if (!isKivoraCharacterId(input?.character)) {
    return { ok: false, error: 'Escolha um dos personagens do Kivora.' }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Sua sessão terminou. Entre de novo para salvar.' }
  if (await isRateLimited('profile_save', user.id, 20, 10 * 60)) {
    return { ok: false, error: 'Muitas mudanças seguidas. Espere alguns minutos e tente de novo.' }
  }

  const profile = { name, character: input.character }
  const { error } = await supabase.auth.updateUser({ data: { [PROFILE_METADATA_KEY]: profile } })
  if (error) {
    console.error('Learner profile update failed', { userId: user.id, code: error.code })
    return { ok: false, error: 'Não foi possível salvar o perfil. Tente novamente.' }
  }

  revalidatePath('/', 'layout')
  return { ok: true, profile }
}
