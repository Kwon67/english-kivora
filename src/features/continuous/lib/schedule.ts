import { REVIEW_GRADE } from '@/features/review/lib/reviewGrades'
import { nextLapseCount } from '@/features/review/lib/leech'
import { EASY_INTERVAL_DAYS, scheduleReview, toSchedulingState } from '@/features/review/lib/learningSteps'
import type { CardReviewUpsert, ExistingReviewRow } from '@/features/review/lib/gameSrsSync'
import { getAppDateString, getAppDayStartUtcIso, shiftAppDate } from '@/lib/timezone'
import { spreadReturns } from './limit'
import type { ContinuousSave } from './types'

export type ReviewVersion = ExistingReviewRow & { review_date: string; first_reviewed_at?: string | null }
export type PlannedWrite = { row: CardReviewUpsert; expected: number; existing: boolean }

/** O começo de um dia do app, `days` dias depois de hoje. */
function dayStart(now: Date, days: number) {
  return getAppDayStartUtcIso(shiftAppDate(getAppDateString(now), days))
}

/** Erro numa frase antiga volta amanhã. Um minuto depois da virada, pra não se confundir com frase nova adiantada. */
function missReturn(now: Date) {
  return new Date(Date.parse(dayStart(now, 1)) + 60_000).toISOString()
}

/**
 * O que uma rodada muda na Revisão.
 *
 * Nada aqui vence hoje: o plano do dia já fechou, e uma frase voltando em um minuto o abriria de novo. Frase nova começa
 * a voltar de amanhã em diante, espalhada; erro volta amanhã; frase dominada volta em quatro dias; acerto só conta pra
 * quem já estava na hora. Repetir o mesmo envio não muda nada, então uma rodada pode ser salva de novo sem medo.
 */
export function planContinuousWrites(input: {
  userId: string
  now: Date
  save: ContinuousSave
  packIdByCardId: Map<string, string>
  existing: Map<string, ReviewVersion>
  /** Quantas frases já voltam em cada um dos próximos dias (0 = amanhã). */
  byDay: number[]
}): PlannedWrite[] {
  const { userId, now, save, packIdByCardId, existing, byDay } = input
  const nowIso = now.toISOString()
  const today = getAppDateString(now)
  const missed = new Set(save.missed)
  const mastered = new Set(save.mastered.filter((id) => !missed.has(id)))
  const writes: PlannedWrite[] = []
  const base = (id: string) => ({ user_id: userId, card_id: id, pack_id: packIdByCardId.get(id) as string })

  const fresh = [...new Set(save.met)].filter((id) => packIdByCardId.has(id) && !existing.has(id))
  const steady = fresh.filter((id) => !missed.has(id) && !mastered.has(id))
  const returns = spreadReturns(steady.length, byDay)
  for (const id of fresh) {
    const wrong = missed.has(id)
    const graduated = mastered.has(id)
    const days = wrong ? 1 : graduated ? EASY_INTERVAL_DAYS : returns[steady.indexOf(id)]
    writes.push({
      expected: 0, existing: false,
      row: {
        ...base(id), review_date: nowIso, next_review_date: dayStart(now, days), interval_days: graduated ? EASY_INTERVAL_DAYS : 0, ease_factor: 2.5,
        repetitions: graduated ? 1 : 0, learning_step: graduated ? null : wrong ? 0 : 1, lapses: 0,
        quality: wrong ? REVIEW_GRADE.AGAIN : REVIEW_GRADE.GOOD, total_reviews: 1,
      },
    })
  }

  const met = new Set(fresh)
  for (const id of new Set([...save.missed, ...mastered, ...save.recalled])) {
    const row = existing.get(id)
    if (met.has(id) || !packIdByCardId.has(id)) continue
    const version = { expected: row?.total_reviews ?? 0, existing: Boolean(row) }
    const nextDay = row ? getAppDateString(row.next_review_date) : null
    const state = toSchedulingState({ ...row, isNew: !row })

    if (missed.has(id)) {
      // Já está marcada pra voltar por erro: o mesmo dia não castiga duas vezes.
      if (row && row.quality === REVIEW_GRADE.AGAIN && nextDay !== null && nextDay > today) continue
      const scheduled = scheduleReview(REVIEW_GRADE.AGAIN, state)
      writes.push({
        ...version,
        row: {
          ...base(id), review_date: row?.review_date ?? nowIso,
          next_review_date: row && isAheadIntroduction(row) ? dayStart(now, 1) : row ? missReturn(now) : dayStart(now, 1),
          interval_days: scheduled.intervalDays, ease_factor: scheduled.easeFactor, repetitions: scheduled.repetitions, learning_step: scheduled.learningStep,
          lapses: nextLapseCount(REVIEW_GRADE.AGAIN, row?.lapses ?? 0, (row?.repetitions ?? 0) > 0), quality: REVIEW_GRADE.AGAIN, total_reviews: (row?.total_reviews ?? 0) + 1,
        },
      })
      continue
    }

    if (!row) continue
    if (mastered.has(id) && isAheadIntroduction(row) && getAppDateString(row.review_date) === today && row.learning_step != null) {
      writes.push({
        ...version,
        row: {
          ...base(id), review_date: row.review_date, next_review_date: dayStart(now, EASY_INTERVAL_DAYS), interval_days: EASY_INTERVAL_DAYS, ease_factor: row.ease_factor ?? 2.5,
          repetitions: 1, learning_step: null, lapses: row.lapses ?? 0, quality: REVIEW_GRADE.GOOD, total_reviews: (row.total_reviews ?? 0) + 1,
        },
      })
      continue
    }
    if (save.recalled.includes(id) && Date.parse(row.next_review_date) <= now.getTime()) {
      const scheduled = scheduleReview(REVIEW_GRADE.GOOD, state)
      // O degrau de dez minutos vira amanhã: aqui a frase já foi lembrada, e hoje ela não precisa voltar.
      const minutes = scheduled.graduated ? scheduled.intervalMinutes : null
      writes.push({
        ...version,
        row: {
          ...base(id), review_date: nowIso, next_review_date: minutes === null ? missReturn(now) : new Date(now.getTime() + minutes * 60_000).toISOString(),
          interval_days: scheduled.intervalDays, ease_factor: scheduled.easeFactor, repetitions: scheduled.repetitions, learning_step: scheduled.learningStep,
          lapses: row.lapses ?? 0, quality: REVIEW_GRADE.GOOD, total_reviews: (row.total_reviews ?? 0) + 1,
        },
      })
    }
  }
  return writes
}

/**
 * Frase que entrou pelo modo contínuo e ainda não passou pela Revisão. Ela é a única que vence exatamente na virada do
 * dia: a Revisão agenda por minutos a partir da resposta. Serve pra ela não aparecer como "frase revisada hoje".
 */
export function isAheadIntroduction(review: { review_date: string; next_review_date: string }): boolean {
  const next = Date.parse(review.next_review_date)
  if (!Number.isFinite(next)) return false
  const day = getAppDateString(review.next_review_date)
  return day > getAppDateString(review.review_date) && Date.parse(getAppDayStartUtcIso(day)) === next
}

/** Quantas frases voltam em cada um dos próximos dias. O que já venceu entra em amanhã. */
export function returnsByDay(reviews: { next_review_date: string }[], now: Date, days = 7): number[] {
  const today = getAppDateString(now)
  const byDay = Array.from({ length: days }, () => 0)
  for (const review of reviews) {
    const day = getAppDateString(review.next_review_date)
    const index = day <= today ? 0 : byDay.findIndex((_, at) => shiftAppDate(today, at + 1) === day)
    if (index >= 0) byDay[index] += 1
  }
  return byDay
}
