import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'
import { getCurriculumState } from '@/features/curriculum/lib/curriculumState'
import { alignProfileToCurriculum, getUserCefrProfile, type UserCefrProfile } from './cefrAssessment'

/**
 * O nível do membro em todo o app: o perfil do estimador alinhado ao nível do curso (o mesmo do
 * "Nível A1" da página inicial e do bambu). Use este no lugar de getUserCefrProfile.
 */
export async function getLearnerCefrProfile(
  supabase: SupabaseClient,
  userId: string,
  metadata?: Parameters<typeof getUserCefrProfile>[2]
): Promise<UserCefrProfile> {
  const [profile, curriculum] = await Promise.all([
    getUserCefrProfile(supabase, userId, metadata),
    getCurriculumState(userId),
  ])
  return alignProfileToCurriculum(profile, curriculum.currentLevel)
}
