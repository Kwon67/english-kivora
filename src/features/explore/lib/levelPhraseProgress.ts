import type { SupabaseClient } from '@supabase/supabase-js'

export type LevelPhraseProgress = { studied: number; total: number }

export const EMPTY_LEVEL_PHRASE_PROGRESS: LevelPhraseProgress = { studied: 0, total: 0 }

/**
 * Frases do nível atual e quantas delas o membro já estudou (pelo menos uma revisão em card_reviews).
 * É o que faz o verde do bambu subir aos poucos, frase por frase, dentro do nível.
 */
export async function loadLevelPhraseProgress(
  supabase: SupabaseClient,
  userId: string,
  levelPackIds: readonly string[],
): Promise<LevelPhraseProgress> {
  if (levelPackIds.length === 0) return EMPTY_LEVEL_PHRASE_PROGRESS
  const ids = [...levelPackIds]
  const [totalResult, studiedResult] = await Promise.all([
    supabase.from('cards').select('id', { count: 'exact', head: true }).in('pack_id', ids),
    supabase.from('card_reviews').select('card_id', { count: 'exact', head: true })
      .eq('user_id', userId).in('pack_id', ids).gt('total_reviews', 0),
  ])
  if (totalResult.error || studiedResult.error) return EMPTY_LEVEL_PHRASE_PROGRESS
  return { studied: studiedResult.count ?? 0, total: totalResult.count ?? 0 }
}
