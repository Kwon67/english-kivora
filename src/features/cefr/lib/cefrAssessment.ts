import {
  estimateUserLevel,
  mergeLevelScores,
  type PracticeEvidence,
  type LevelScores,
} from '@/features/cefr/lib/estimateUserLevel'
import {
  getCefrLevelLabel,
  getCefrLevelWeight,
  isLearnerCefrLevel,
  normalizePackLevel,
  getNextLearnerLevel,
  type LearnerCefrLevel,
} from '@/features/cefr/lib/cefrLevels'

/** How long after a level change the UI should keep explaining it to the learner. */
const LEVEL_CHANGE_NOTICE_WINDOW_DAYS = 7
import type { SupabaseClient } from '@supabase/supabase-js'

type AssessmentRow = {
  user_id: string
  estimated_level: LearnerCefrLevel | null
  confidence: number
  total_interactions: number
  level_scores: LevelScores
  level_source: 'auto' | 'manual'
  assessed_at: string | null
  previous_level: LearnerCefrLevel | null
  level_changed_at: string | null
}

export type UserCefrProfile = {
  level: LearnerCefrLevel | null
  levelName: string
  confidence: number
  totalInteractions: number
  assessing: boolean
  nextLevel: LearnerCefrLevel | null
  progressToNext: number | null
  source: 'auto' | 'manual' | 'metadata'
  /** True when the level was recently lowered by the auto-estimator — used to
   *  explain the change to the learner instead of letting it happen silently. */
  didLevelDrop?: boolean
  previousLevel?: LearnerCefrLevel | null
}

function isRecentLevelDrop(
  previousLevel: LearnerCefrLevel | null,
  level: LearnerCefrLevel | null,
  levelChangedAt: string | null
): boolean {
  if (!previousLevel || !level || !levelChangedAt) return false
  if (getCefrLevelWeight(level) >= getCefrLevelWeight(previousLevel)) return false

  const changedAt = new Date(levelChangedAt).getTime()
  if (Number.isNaN(changedAt)) return false

  const ageDays = (Date.now() - changedAt) / (1000 * 60 * 60 * 24)
  return ageDays >= 0 && ageDays <= LEVEL_CHANGE_NOTICE_WINDOW_DAYS
}

function parseLevelScores(value: unknown): LevelScores {
  if (!value || typeof value !== 'object') return {}
  return value as LevelScores
}

function isAssessmentTableMissing(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false
  return (
    error.code === '42P01' ||
    /user_cefr_assessments/i.test(error.message || '')
  )
}

export async function getPackCefrLevel(
  supabase: SupabaseClient,
  packId: string
): Promise<LearnerCefrLevel> {
  const { data } = await supabase.from('packs').select('level').eq('id', packId).maybeSingle()
  return normalizePackLevel(data?.level)
}

export async function getUserCefrProfile(
  supabase: SupabaseClient,
  userId: string,
  metadata?: { english_level?: string; english_level_name?: string; english_level_source?: string }
): Promise<UserCefrProfile> {
  const { data, error } = await supabase
    .from('user_cefr_assessments')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()

  if (!error && data) {
    const row = data as AssessmentRow
    const estimate = estimateUserLevel(
      parseLevelScores(row.level_scores),
      row.total_interactions,
      row.estimated_level ? { level: row.estimated_level, confidence: row.confidence } : undefined
    )

    const level =
      row.level_source === 'manual' && row.estimated_level
        ? row.estimated_level
        : estimate.estimatedLevel ?? row.estimated_level

    return {
      level,
      levelName: getCefrLevelLabel(level),
      confidence: row.level_source === 'manual' ? 100 : estimate.confidence,
      totalInteractions: row.total_interactions,
      assessing: row.level_source === 'manual' ? false : estimate.assessing,
      nextLevel: getNextLearnerLevel(level),
      progressToNext: level === estimate.estimatedLevel ? estimate.progressToNext : 0,
      source: row.level_source,
      previousLevel: row.previous_level,
      didLevelDrop: isRecentLevelDrop(row.previous_level, level, row.level_changed_at),
    }
  }

  if (error && !isAssessmentTableMissing(error)) {
    console.error('Failed to load CEFR assessment', { userId, error })
  }

  const metadataLevel = metadata?.english_level
  if (isLearnerCefrLevel(metadataLevel)) {
    return {
      level: metadataLevel,
      levelName: metadata?.english_level_name || getCefrLevelLabel(metadataLevel),
      confidence: 100,
      totalInteractions: 0,
      assessing: false,
      nextLevel: getNextLearnerLevel(metadataLevel),
      progressToNext: getNextLearnerLevel(metadataLevel) ? 0 : null,
      source: 'metadata',
      previousLevel: null,
      didLevelDrop: false,
    }
  }

  return {
    level: null,
    levelName: 'Em avaliação',
    confidence: 0,
    totalInteractions: 0,
    assessing: true,
    nextLevel: 'A1',
    progressToNext: 0,
    source: 'auto',
    previousLevel: null,
    didLevelDrop: false,
  }
}

async function syncUserMetadataLevel(
  userId: string,
  level: LearnerCefrLevel | null,
  source: 'auto' | 'manual'
) {
  try {
    const { createAdminClient } = await import('@/lib/supabase/server')
    const adminSupabase = createAdminClient()
    if (!adminSupabase) return

    await adminSupabase.auth.admin.updateUserById(userId, {
      user_metadata: {
        english_level: level,
        english_level_name: level ? getCefrLevelLabel(level) : 'Em avaliação',
        english_level_source: source,
      },
    })
  } catch (error) {
    console.error('Failed to sync CEFR level to user metadata', { userId, error })
  }
}

export async function recordCefrInteraction(
  supabase: SupabaseClient,
  userId: string,
  packId: string,
  input: { correct: number; total?: number } & PracticeEvidence
): Promise<void> {
  const total = Math.max(1, input.total ?? 1)
  const correct = Math.max(0, Math.min(total, input.correct))
  const packLevel = await getPackCefrLevel(supabase, packId)

  // Optimistic compare-and-set avoids dropping evidence when two activities finish together.
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const { data: existing, error: loadError } = await supabase
      .from('user_cefr_assessments').select('*').eq('user_id', userId).maybeSingle()
    if (loadError) {
      if (!isAssessmentTableMissing(loadError)) console.error('Failed to load CEFR stats', loadError)
      return
    }
    const merged = mergeLevelScores(parseLevelScores(existing?.level_scores), packLevel, correct, total, { ...input, packId })
    if (merged.totalInteractions === 0) return
    const nextTotalInteractions = (existing?.total_interactions ?? 0) + merged.totalInteractions
    const manual = existing?.level_source === 'manual'
    const previousLevel = (existing?.estimated_level as LearnerCefrLevel | null) ?? null
    const estimate = manual ? null : estimateUserLevel(merged.scores, nextTotalInteractions,
      previousLevel ? { level: previousLevel, confidence: Number(existing?.confidence ?? 0) } : undefined)
    const levelChanged = Boolean(estimate && estimate.estimatedLevel !== previousLevel)
    const payload = {
      user_id: userId,
      level_scores: merged.scores,
      total_interactions: nextTotalInteractions,
      assessed_at: new Date().toISOString(),
      ...(estimate ? {
        estimated_level: estimate.estimatedLevel,
        confidence: estimate.confidence,
        level_source: 'auto' as const,
        previous_level: levelChanged ? previousLevel : existing?.previous_level ?? null,
        level_changed_at: levelChanged ? new Date().toISOString() : existing?.level_changed_at ?? null,
      } : {}),
    }
    const result = existing
      ? await supabase.from('user_cefr_assessments').update(payload)
          .eq('user_id', userId).eq('total_interactions', existing.total_interactions)
          .eq('level_source', existing.level_source).select('user_id').maybeSingle()
      : await supabase.from('user_cefr_assessments').insert(payload).select('user_id').maybeSingle()
    if (result.error && result.error.code !== '23505') {
      if (!isAssessmentTableMissing(result.error)) console.error('Failed to save CEFR stats', result.error)
      return
    }
    if (result.data) {
      if (estimate && levelChanged) await syncUserMetadataLevel(userId, estimate.estimatedLevel, 'auto')
      return
    }
  }
  console.warn('CEFR evidence was not saved after concurrent updates')
}

export async function setPlacementCefrLevel(
  supabase: SupabaseClient,
  userId: string,
  level: LearnerCefrLevel,
  confidence: number,
  options?: { atCeiling?: boolean }
): Promise<void> {
  const boundedConfidence = Math.max(0, Math.min(100, Math.round(confidence)))
  const { data: existing } = await supabase
    .from('user_cefr_assessments')
    .select('estimated_level, level_scores, total_interactions')
    .eq('user_id', userId)
    .maybeSingle()

  const { error } = await supabase.from('user_cefr_assessments').upsert(
    {
      user_id: userId,
      estimated_level: level,
      confidence: boundedConfidence,
      total_interactions: existing?.total_interactions ?? 0,
      level_scores: {
        ...parseLevelScores(existing?.level_scores),
        placement: { level, confidence: boundedConfidence },
      },
      level_source: 'auto',
      assessed_at: new Date().toISOString(),
      previous_level: (existing?.estimated_level as LearnerCefrLevel | null) ?? null,
      level_changed_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  )

  if (error && !isAssessmentTableMissing(error)) {
    console.error('Failed to set placement CEFR level', error)
  }

  await syncUserMetadataLevel(userId, level, 'auto')

  if (options?.atCeiling) {
    try {
      const { createAdminClient } = await import('@/lib/supabase/server')
      const adminSupabase = createAdminClient()
      if (!adminSupabase) return

      await adminSupabase.auth.admin.updateUserById(userId, {
        user_metadata: {
          english_level: level,
          english_level_name: `${getCefrLevelLabel(level)}+`,
          english_level_source: 'auto',
          placement_at_ceiling: true,
        },
      })
    } catch (error) {
      console.error('Failed to sync placement ceiling metadata', { userId, error })
    }
  }
}

export async function setManualCefrLevel(
  supabase: SupabaseClient,
  userId: string,
  level: LearnerCefrLevel
): Promise<void> {
  const { data: existing, error: loadError } = await supabase
    .from('user_cefr_assessments')
    .select('estimated_level, level_scores, total_interactions')
    .eq('user_id', userId)
    .maybeSingle()

  if (loadError) throw new Error('Não foi possível consultar o nível atual.')
  // Patch only level fields: concurrent study must retain its evidence and counters.
  const payload = {
    user_id: userId, estimated_level: level, confidence: 100, level_source: 'manual',
    assessed_at: new Date().toISOString(), previous_level: existing?.estimated_level ?? null,
    level_changed_at: new Date().toISOString(),
  }
  const { error } = existing
    ? await supabase.from('user_cefr_assessments').update(payload).eq('user_id', userId)
    : await supabase.from('user_cefr_assessments').upsert(payload, { onConflict: 'user_id' })
  if (error) throw new Error('Não foi possível salvar o nível do membro.')

  await syncUserMetadataLevel(userId, level, 'manual')
}

/**
 * O nível que o membro vê e recebe é o nível do curso: todo mundo começa no A1 e só sobe passando
 * na prova do nível. O estimador continua medindo, mas não pode mostrar nem entregar um nível acima
 * do curso (ele chegou a mostrar B1 para quem estava no A1). Abaixo do curso também não: quem já
 * passou na prova está naquele nível.
 */
export function alignProfileToCurriculum(profile: UserCefrProfile, curriculumLevel: LearnerCefrLevel): UserCefrProfile {
  if (profile.level === curriculumLevel) return { ...profile, assessing: false }
  const nextLevel = getNextLearnerLevel(curriculumLevel)
  return {
    ...profile,
    level: curriculumLevel,
    levelName: getCefrLevelLabel(curriculumLevel),
    assessing: false,
    nextLevel,
    progressToNext: nextLevel ? 0 : null,
    didLevelDrop: false,
    previousLevel: null,
  }
}
