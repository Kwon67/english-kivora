'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { isContinuousOpen } from '@/features/continuous/lib/ahead'
import { loadContinuousOffer, loadLessonRows, loadSoonestReviews, REVIEW_COLUMNS } from '@/features/continuous/lib/loadContinuous'
import { planContinuousWrites, returnsByDay, type ReviewVersion } from '@/features/continuous/lib/schedule'
import type { ContinuousOffer } from '@/features/continuous/lib/types'
import { isAssignmentCompleted, isExtraAssignment } from '@/features/game/lib/assignmentStatus'
import { ReviewConflictError, saveReviewRecord } from '@/features/review/lib/saveReviewRecord'
import { updateStreak } from '@/features/streak/lib/streak'
import { logger } from '@/lib/logger'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import { getAppDateString } from '@/lib/timezone'

const Ids = z.array(z.string().uuid()).max(60)
const SaveSchema = z.object({ met: Ids, missed: Ids, mastered: Ids, recalled: Ids, lessonPackId: z.string().uuid().optional() })

export type SaveContinuousResult = { success: true; offer: ContinuousOffer } | { success: false }

/**
 * Guarda uma rodada do modo contínuo e devolve o que vem depois.
 *
 * Não cria partida, medalha nem evidência de nível: só mexe na agenda das frases e, quando a pessoa conhece a lição
 * inteira, marca a lição como feita. A frase nova só entra se for da próxima lição do curso e se ela couber hoje, então
 * um pedido forjado não abre conteúdo que o aluno ainda não alcançou.
 */
export async function saveContinuousRoundAction(input: z.input<typeof SaveSchema>): Promise<SaveContinuousResult> {
  const parsed = SaveSchema.safeParse(input)
  if (!parsed.success) return { success: false }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false }

  const now = new Date()
  const today = getAppDateString(now)
  const userId = user.id
  const options = { userId, metadata: user.user_metadata, now }
  try {
    const [lessons, reviews] = await Promise.all([loadLessonRows(supabase, userId), loadSoonestReviews(supabase, userId)])
    const save = { ...parsed.data, met: [...parsed.data.met] }
    let lesson: ContinuousOffer['lesson'] = null
    if (save.met.length > 0) {
      const offer = isContinuousOpen(lessons, today) ? await loadContinuousOffer(supabase, options, { lessons, reviews }) : null
      lesson = offer?.lesson?.packId === save.lessonPackId ? offer?.lesson ?? null : null
      const allowed = new Set(lesson?.fresh.map((phrase) => phrase.id))
      save.met = save.met.filter((id) => allowed.has(id))
    }

    const ids = [...new Set([...save.met, ...save.missed, ...save.mastered, ...save.recalled])]
    if (ids.length > 0) {
      const [cards, rows] = await Promise.all([
        supabase.from('cards').select('id,pack_id').in('id', ids),
        supabase.from('card_reviews').select(REVIEW_COLUMNS).eq('user_id', userId).in('card_id', ids),
      ])
      if (cards.error || rows.error) throw new Error('Não foi possível ler as frases da rodada.')
      const known = new Set([...lessons.map((row) => row.pack_id), ...(lesson ? [lesson.packId] : []), ...(rows.data ?? []).map((row) => row.pack_id as string)])
      const writes = planContinuousWrites({
        userId, now, save, byDay: returnsByDay(reviews, now),
        packIdByCardId: new Map((cards.data ?? []).filter((card) => known.has(card.pack_id)).map((card) => [card.id as string, card.pack_id as string])),
        existing: new Map(((rows.data ?? []) as unknown as ReviewVersion[]).map((row) => [row.card_id, row])),
      })
      const results = await Promise.allSettled(writes.map((write) => saveReviewRecord(supabase, write.row, write.expected, write.existing)))
      // Outra aba mexeu na mesma frase: vale o que ela gravou.
      const failed = results.find((result) => result.status === 'rejected' && !(result.reason instanceof ReviewConflictError))
      if (failed) throw new Error('Não foi possível salvar todas as frases da rodada.')
    }

    if (lesson && save.met.length > 0) await markLesson(userId, today, lesson.packId, save.met.length >= lesson.fresh.length, lessons)
    // Estudar aqui é estudar: o dia entra na sequência, que é constância, não nota.
    await updateStreak(userId).catch((error) => logger.error('Failed to update streak after continuous round', { userId, error }))

    const offer = await loadContinuousOffer(await createClient({ fresh: true }), options)
    revalidatePath('/home')
    revalidatePath('/courses')
    return { success: true, offer }
  } catch (error) {
    logger.error('Failed to save continuous round', { userId, error })
    return { success: false }
  }
}

/** A linha da lição nasce na primeira frase conhecida e fecha na última. A marca `extra` a deixa fora do plano e das metas. */
async function markLesson(userId: string, today: string, packId: string, done: boolean, lessons: Awaited<ReturnType<typeof loadLessonRows>>) {
  const admin = createAdminClient()
  if (!admin) throw new Error('SUPABASE_SERVICE_ROLE_KEY ausente')
  const status = done ? 'completed|extra=1' : 'pending|extra=1'
  const open = lessons.find((row) => row.pack_id === packId && row.assigned_date === today && isExtraAssignment(row.status))
  if (open) {
    if (isAssignmentCompleted(open.status) || !done) return
    const { error } = await admin.from('assignments').update({ status }).eq('id', open.id).eq('user_id', userId)
    if (error) throw new Error(error.message)
    return
  }
  const { error } = await admin.from('assignments').upsert(
    { user_id: userId, pack_id: packId, game_mode: 'flashcard', status, assigned_date: today, assigned_by: 'auto', reward_badge_id: null },
    { onConflict: 'user_id,assigned_date,pack_id,game_mode' },
  )
  if (error) throw new Error(error.message)
}
