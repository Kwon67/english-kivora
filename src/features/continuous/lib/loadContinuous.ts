import 'server-only'

import { getLearnerCefrProfile } from '@/features/cefr/lib/learnerLevel'
import type { LearnerCefrLevel } from '@/features/cefr/lib/cefrLevels'
import { loadCurriculumProgressState } from '@/features/curriculum/lib/curriculumProgressState'
import { getCurriculumState } from '@/features/curriculum/lib/curriculumState'
import { isAssignmentCompleted, isExtraAssignment } from '@/features/game/lib/assignmentStatus'
import { resolveAdaptiveStudyLevel } from '@/features/learning/lib/adaptivePlan'
import { isLeech } from '@/features/review/lib/leech'
import { REVIEW_GRADE } from '@/features/review/lib/reviewGrades'
import { isPlayableAssignmentGameMode } from '@/features/review/lib/reviewSchedules'
import { loadStudyEvidence } from '@/features/study/lib/studyEvidence'
import { aggregateStudyDays, type StudyDay } from '@/features/study/lib/studyQuality'
import { hasCardAudio } from '@/lib/staticAudio'
import type { createClient } from '@/lib/supabase/server'
import { getAppDateString, getAppDayStartUtcIso, shiftAppDate } from '@/lib/timezone'
import { aheadToday, isContinuousOpen } from './ahead'
import { READY_WINDOW_DAYS, resolveExamInvite } from './examInvite'
import { lessonLimit, upcomingLoad } from './limit'
import { FRESH_PER_ROUND } from './round'
import { returnsByDay } from './schedule'
import type { ContinuousOffer, ContinuousPhrase } from './types'

type Db = Awaited<ReturnType<typeof createClient>>

export type LessonRow = { id: string; pack_id: string; status: string; assigned_date: string; assigned_by: string; game_mode: string; packs: { name: string } | null }
type CardRow = { id: string; pack_id: string; english_phrase: string; portuguese_translation: string; accepted_translations: string[] | null; audio_url: string | null }
export type ReviewRow = {
  card_id: string; pack_id: string; review_date: string; next_review_date: string; interval_days: number | null; ease_factor: number | null; repetitions: number | null
  learning_step: number | null; lapses: number | null; quality: number | null; total_reviews: number | null; first_reviewed_at: string | null; cards: CardRow | null
}

const CARD_COLUMNS = 'id,pack_id,english_phrase,portuguese_translation,accepted_translations,audio_url'
export const REVIEW_COLUMNS = 'card_id,pack_id,review_date,next_review_date,interval_days,ease_factor,repetitions,learning_step,lapses,quality,total_reviews,first_reviewed_at'
/** As frases que voltam mais cedo são as menos firmes, e é com elas que vale treinar. */
const SOONEST = 300
/** Frases que vão pro aparelho: rodada nenhuma precisa de mais que isto. */
const POOL_SIZE = 90
/** De quantas lições feitas ainda se puxa frase que a Revisão não apresentou. */
const RECENT_LESSONS = 6

function toPhrase(card: CardRow, review: ReviewRow | null, now: Date): ContinuousPhrase {
  const quality = review?.quality ?? null
  return {
    id: card.id, packId: card.pack_id, english: card.english_phrase, portuguese: card.portuguese_translation,
    accepted: (card.accepted_translations ?? []).slice(0, 6), audioUrl: card.audio_url,
    audio: hasCardAudio(card),
    shaky: review !== null && ((quality !== null && quality < REVIEW_GRADE.HARD) || (review.lapses ?? 0) >= 3),
    due: review !== null && Date.parse(review.next_review_date) <= now.getTime(),
    strength: (review?.repetitions ?? 0) > 0 ? review?.interval_days ?? 0 : 0,
  }
}

function must<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error || result.data === null) throw new Error('Não foi possível preparar a prática contínua.')
  return result.data
}

export async function loadLessonRows(db: Db, userId: string): Promise<LessonRow[]> {
  const rows = must(await db.from('assignments').select('id,pack_id,status,assigned_date,assigned_by,game_mode,packs(name)')
    .eq('user_id', userId).order('assigned_date', { ascending: false }).order('created_at', { ascending: false }).limit(1000))
  return (rows as unknown as LessonRow[]).filter((row) => isPlayableAssignmentGameMode(row.game_mode))
}

export async function loadSoonestReviews(db: Db, userId: string): Promise<ReviewRow[]> {
  const rows = must(await db.from('card_reviews').select(`${REVIEW_COLUMNS},cards(${CARD_COLUMNS})`)
    .eq('user_id', userId).gt('total_reviews', 0).order('next_review_date', { ascending: true }).limit(SOONEST))
  return (rows as unknown as ReviewRow[]).filter((row) => !isLeech(row.lapses, row.quality))
}

/** A próxima lição do curso que cabe ao aluno agora, a mesma ordem do plano do dia. */
async function findNextLesson(db: Db, levels: Promise<LevelLesson[]>[]) {
  for (const packs of levels) {
    for (const pack of (await packs).filter((item) => !item.completed).slice(0, 3)) {
      const cards = must(await db.from('cards').select(CARD_COLUMNS).eq('pack_id', pack.id)
        .order('curriculum_position', { ascending: true, nullsFirst: false }).order('created_at', { ascending: true }).order('id').limit(60)) as unknown as CardRow[]
      if (cards.length > 0) return { id: pack.id, name: pack.name, cards }
    }
  }
  return null
}

type LevelLesson = { id: string; name: string; completed: boolean }

async function levelLessons(db: Db, userId: string, level: LearnerCefrLevel): Promise<LevelLesson[]> {
  const [{ completedIds }, packs] = await Promise.all([
    loadCurriculumProgressState(db as unknown as Parameters<typeof loadCurriculumProgressState>[0], userId, level),
    db.from('packs').select('id,name,curriculum_position').eq('is_public', true).is('owner_id', null).eq('level', level)
      .order('curriculum_position', { nullsFirst: false }).order('id').then(must),
  ])
  return (packs as { id: string; name: string }[]).map((pack) => ({ id: pack.id, name: pack.name, completed: completedIds.has(pack.id) }))
}

type LoadOptions = {
  userId: string
  metadata?: Parameters<typeof getLearnerCefrProfile>[2]
  now?: Date
  /** O plano pessoal de hoje ainda está sendo montado: lição nova espera, reforço não. */
  preparing?: boolean
}

/** O que vem a seguir: a próxima lição, quanto ainda cabe hoje e se já é hora da prova. */
export async function loadContinuousOffer(db: Db, options: LoadOptions, known?: { lessons: LessonRow[]; reviews: ReviewRow[] }): Promise<ContinuousOffer> {
  const { userId } = options
  const now = options.now ?? new Date()
  const today = getAppDateString(now)
  const [lessons, reviews, curriculum, profile, days] = await Promise.all([
    known?.lessons ?? loadLessonRows(db, userId),
    known?.reviews ?? loadSoonestReviews(db, userId),
    getCurriculumState(userId),
    getLearnerCefrProfile(db as unknown as Parameters<typeof getLearnerCefrProfile>[0], userId, options.metadata),
    loadStudyEvidence(db as unknown as Parameters<typeof loadStudyEvidence>[0], userId, getAppDayStartUtcIso(shiftAppDate(today, -(READY_WINDOW_DAYS - 1))))
      .then(aggregateStudyDays).catch(() => [] as StudyDay[]),
  ])
  // A prática pode estar um degrau abaixo do curso: a lição vem de lá primeiro, igual ao plano do dia.
  const practiceLevel = resolveAdaptiveStudyLevel(curriculum.currentLevel, profile.level)
  const courseLessons = levelLessons(db, userId, curriculum.currentLevel)
  const [level, next] = await Promise.all([
    courseLessons,
    findNextLesson(db, practiceLevel === curriculum.currentLevel ? [courseLessons] : [levelLessons(db, userId, practiceLevel), courseLessons]),
  ])

  const done = aheadToday(lessons, today)
  const limit = lessonLimit(upcomingLoad(returnsByDay(reviews, now)), done.length)
  const exam = resolveExamInvite({
    level: curriculum.currentLevel, passed: curriculum.passed.has(curriculum.currentLevel),
    lessonsDone: level.filter((pack) => pack.completed).length, lessonsTotal: level.length,
    days, lastFailedAt: curriculum.lastFailedAt, now,
  })
  const names = done.map((row) => row.packs?.name ?? '').filter(Boolean)

  if (!next) return { lesson: null, limit: { ...limit, closed: 'level-done' }, exam, names }
  if (options.preparing) return { lesson: null, limit: { ...limit, closed: 'unavailable' }, exam, names }
  // Quem começou uma lição hoje termina, mesmo que a conta de amanhã tenha enchido no meio.
  const started = lessons.some((row) => row.pack_id === next.id && row.assigned_date === today && isExtraAssignment(row.status) && !isAssignmentCompleted(row.status))
  if (limit.closed && !started) return { lesson: null, limit, exam, names }

  const seen = new Set((must(await db.from('card_reviews').select('card_id').eq('user_id', userId).gt('total_reviews', 0).in('card_id', next.cards.map((card) => card.id))) as { card_id: string }[]).map((row) => row.card_id))
  const unseen = next.cards.filter((card) => !seen.has(card.id))
  return {
    // Todas já vistas por outro caminho: a lição passa por algumas uma vez e fecha.
    lesson: { packId: next.id, name: next.name, fresh: (unseen.length > 0 ? unseen : next.cards.slice(0, FRESH_PER_ROUND)).map((card) => toPhrase(card, null, now)), total: next.cards.length, started },
    limit: { ...limit, closed: null }, exam, names,
  }
}

export type ContinuousData = { open: boolean; offer: ContinuousOffer; pool: ContinuousPhrase[] }

export async function loadContinuous(db: Db, options: LoadOptions): Promise<ContinuousData> {
  const { userId } = options
  const now = options.now ?? new Date()
  const today = getAppDateString(now)
  const since = getAppDayStartUtcIso(today)
  // Uma resposta certa pode empurrar a frase para fora das próximas 300 revisões.
  const [lessons, reviews, latest, sessions] = await Promise.all([
    loadLessonRows(db, userId),
    loadSoonestReviews(db, userId),
    db.from('card_reviews').select(`${REVIEW_COLUMNS},cards(${CARD_COLUMNS})`)
      .eq('user_id', userId).gt('total_reviews', 0).gte('review_date', since)
      .order('review_date', { ascending: false }).order('card_id').limit(POOL_SIZE).then(must),
    db.from('game_sessions').select('assignment_id').eq('user_id', userId).gte('completed_at', since)
      .order('completed_at', { ascending: false }).limit(RECENT_LESSONS).then(must),
  ])
  const completed = lessons.filter((row) => isAssignmentCompleted(row.status))
  const packs = new Map(completed.map((row) => [row.id, row.pack_id]))
  const studied = new Set(sessions.flatMap(({ assignment_id }) => {
    const pack = assignment_id && packs.get(assignment_id)
    return pack ? [pack] : []
  }))
  const recent = [...new Set([...studied, ...completed.map((row) => row.pack_id)])].slice(0, RECENT_LESSONS)
  const [offer, lessonCards] = await Promise.all([
    loadContinuousOffer(db, { ...options, now }, { lessons, reviews }),
    recent.length > 0
      ? db.from('cards').select(CARD_COLUMNS).in('pack_id', recent).order('curriculum_position', { ascending: true, nullsFirst: false }).order('id').limit(200).then(must) as unknown as Promise<CardRow[]>
      : Promise.resolve([] as CardRow[]),
  ])

  // As frases das últimas lições que a Revisão ainda não trouxe também já são conhecidas.
  const rows = new Map(reviews.map((row) => [row.card_id, row]))
  for (const row of latest as unknown as ReviewRow[]) rows.set(row.card_id, row)
  const other = lessonCards.filter((card) => !rows.has(card.id))
  if (other.length) {
    const records = must(await db.from('card_reviews').select(`${REVIEW_COLUMNS},cards(${CARD_COLUMNS})`)
      .eq('user_id', userId).in('card_id', other.map((card) => card.id)))
    for (const row of records as unknown as ReviewRow[]) rows.set(row.card_id, row)
  }

  const practiced: ContinuousPhrase[] = []
  const backlog: ContinuousPhrase[] = []
  const reviewed = [...rows.values()].sort((a, b) => Date.parse(b.review_date) - Date.parse(a.review_date))
  for (const row of reviewed) {
    if (!row.cards || isLeech(row.lapses, row.quality)) continue
    const phrase = toPhrase(row.cards, row, now)
    if (getAppDateString(row.review_date) === today || studied.has(row.pack_id)) {
      practiced.push({ ...phrase, practicedToday: true })
    } else backlog.push(phrase)
  }
  for (const card of other) {
    if (rows.has(card.id)) continue
    const phrase = toPhrase(card, null, now)
    if (studied.has(card.pack_id)) practiced.push({ ...phrase, practicedToday: true })
    else backlog.push(phrase)
  }
  const ordered = [
    ...practiced.slice(0, FRESH_PER_ROUND),
    ...backlog.filter((phrase) => phrase.shaky || phrase.due),
    ...practiced.slice(FRESH_PER_ROUND),
    ...backlog.filter((phrase) => !phrase.shaky && !phrase.due),
  ]

  const freshIds = new Set(offer.lesson?.fresh.map((phrase) => phrase.id))
  const texts = new Set<string>()
  const pool = ordered.filter((phrase) => {
    const text = phrase.english.trim().toLowerCase()
    if (!text || !phrase.portuguese.trim() || texts.has(text) || freshIds.has(phrase.id)) return false
    texts.add(text)
    return true
  }).slice(0, POOL_SIZE)

  return { open: isContinuousOpen(lessons, today), offer, pool }
}
