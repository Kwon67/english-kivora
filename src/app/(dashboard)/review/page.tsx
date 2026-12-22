import { parseReviewCardIds } from '@/features/review/lib/reviewCardIds'
import { after } from 'next/server'
import { ensureDailyPlanForUser } from '@/features/study/lib/ensureDailyPlan'
import { redirect } from 'next/navigation'
import { materializeScheduledReviewReleasesForUser } from '@/app/actions'
import { getLearnerCefrProfile } from '@/features/cefr/lib/learnerLevel'
import { buildReviewSessionPayload, buildTargetedReviewSessionPayload } from '@/features/review/lib/reviewSession'
import { createClient } from '@/lib/supabase/server'
import { withTimeout } from '@/lib/withTimeout'
import ReviewClient, { DueCard } from '@/features/review/components/ReviewClient'
import GuidedReviewClient from '@/features/review/components/GuidedReviewClient'
import type { ReviewRestProps } from '@/features/review/components/ReviewRest'
import { FIRST_DAY_LEARN_AHEAD_MINUTES } from '@/features/review/lib/reviewQueue'
import { isPlayableAssignmentGameMode } from '@/features/review/lib/reviewSchedules'
import { isAssignmentCompleted } from '@/features/game/lib/assignmentStatus'
import { isAssignmentInDailyPlan } from '@/features/study/lib/routineAssignments'
import { firstDayInputFrom, getFirstDayPlan } from '@/features/onboarding/lib/firstDayPlan'
import { getAppDateString } from '@/lib/timezone'
import type { Card } from '@/types/database.types'

export const maxDuration = 180

const QUERY_TIMEOUT_MS = 10_000

type ReviewLoadStatus = 'ok' | 'timeout' | 'error'

type ReviewQueuePayload = Awaited<ReturnType<typeof buildReviewSessionPayload>>

const EMPTY_REVIEW_QUEUE: ReviewQueuePayload = {
  dueCards: [],
  dueToday: 0,
  dueTomorrow: 0,
  newCards: 0,
  totalDue: 0,
  totalBacklogDue: 0,
  deferredDue: 0,
  totalReviews: 0,
  unseenInRoutine: 0,
  introducedToday: 0,
  newCardsLimit: 10,
  sessionLimit: 10,
  dailyCardsReviewed: 0,
  introducedBefore: 0,
  recalledToday: 0,
  learningToday: 0,
  nextDueAt: null,
  packCardsByPackId: {},
}

type LessonRow = { id: string; status: string; assigned_date: string; assigned_by: string; game_mode: string; packs: { name: string } | null }

async function loadReviewQueue(
  queuePromise: Promise<ReviewQueuePayload>
): Promise<{
  status: ReviewLoadStatus
  queue: ReviewQueuePayload
  errorMessage?: string
}> {
  try {
    const result = await Promise.race([
      queuePromise.then((queue) => ({ kind: 'ok' as const, queue })),
      new Promise<{ kind: 'timeout' }>((resolve) => {
        setTimeout(() => resolve({ kind: 'timeout' }), QUERY_TIMEOUT_MS)
      }),
    ])

    if (result.kind === 'timeout') {
      return { status: 'timeout', queue: EMPTY_REVIEW_QUEUE }
    }

    return { status: 'ok', queue: result.queue }
  } catch (error) {
    return {
      status: 'error',
      queue: EMPTY_REVIEW_QUEUE,
      errorMessage: error instanceof Error ? error.message : 'Não foi possível carregar a revisão.',
    }
  }
}

function buildInitialStats(cards: DueCard[], sessionLimit: number) {
  return {
    newCards: cards.filter((card) => card.isNew).length,
    learning: cards.filter((card) => !card.isNew && card.repetitions < 2).length,
    review: cards.filter((card) => !card.isNew && card.repetitions >= 2).length,
    sessionLimit,
  }
}

export default async function ReviewPage({
  searchParams,
}: {
  searchParams?: Promise<{ cards?: string; source?: string; mode?: string }>
}) {
  const slow = Number(((await searchParams) as Record<string,string>).slow ?? 0); if (slow) await new Promise(r => setTimeout(r, slow))
  const params = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await withTimeout(
    supabase.auth.getUser(),
    QUERY_TIMEOUT_MS,
    { data: { user: null }, error: null } as unknown as Awaited<ReturnType<typeof supabase.auth.getUser>>
  )

  if (!user) {
    redirect('/login')
  }

  after(async () => {
    try { await ensureDailyPlanForUser(user.id, user.user_metadata) }
    catch { console.error('Não foi possível preparar a rotina em segundo plano.') }
  })

  void materializeScheduledReviewReleasesForUser(user.id).catch(() => undefined)

  const source = params?.source
  const targetedSource = source === 'blitz' || source === 'problem' ? source : null
  const targetedCardIds = targetedSource ? parseReviewCardIds(params?.cards) : []
  const isTargetedReview = targetedCardIds.length > 0

  const loadLessons = async (db = supabase): Promise<LessonRow[]> => {
    const { data } = await db.from('assignments')
      .select('id,status,assigned_date,assigned_by,game_mode,packs(name)')
      .eq('user_id', user.id)
      .order('assigned_date', { ascending: true })
      .order('created_at', { ascending: true })
    return ((data ?? []) as unknown as LessonRow[]).filter(row => isPlayableAssignmentGameMode(row.game_mode))
  }
  const buildQueue = async (learnAheadMinutes?: number, db = supabase) => {
    const perfil = await getLearnerCefrProfile(db, user.id, user.user_metadata)
    return buildReviewSessionPayload(
      db as unknown as Parameters<typeof buildReviewSessionPayload>[0],
      user.id,
      perfil.level,
      { learnAheadMinutes }
    )
  }
  const queuePromise = isTargetedReview
    ? buildTargetedReviewSessionPayload(
        supabase as unknown as Parameters<typeof buildTargetedReviewSessionPayload>[0],
        user.id,
        targetedCardIds
      )
    : buildQueue()

  const lessonsPromise: Promise<LessonRow[]> = isTargetedReview
    ? Promise.resolve([])
    : withTimeout(loadLessons(), QUERY_TIMEOUT_MS, []).catch(() => [])
  const [loaded, loadedLessons] = await Promise.all([loadReviewQueue(queuePromise), lessonsPromise])
  const { status: loadStatus, errorMessage: loadErrorMessage } = loaded
  let queue = loaded.queue
  let lessons = loadedLessons

  const today = getAppDateString()
  if (!isTargetedReview && loadStatus === 'ok' && queue.dueCards.length === 0 && !lessons.some(lesson => lesson.assigned_date === today)) {
    // An empty queue before today's plan exists proves nothing. Whoever opens Revisão first (a new
    // account, or the first visit of the day) gets the plan made now, and the queue read again.
    const plan = await withTimeout(ensureDailyPlanForUser(user.id, user.user_metadata).catch(() => null), QUERY_TIMEOUT_MS, null)
    if (plan?.created) {
      // The same reads again: without a client of their own, React answers them from memory, still empty.
      const fresh = await createClient({ fresh: true })
      const [reloaded, refreshedLessons] = await Promise.all([loadReviewQueue(buildQueue(undefined, fresh)), withTimeout(loadLessons(fresh), QUERY_TIMEOUT_MS, lessons).catch(() => lessons)])
      if (reloaded.status === 'ok') queue = reloaded.queue
      lessons = refreshedLessons
    }
  }

  const pendingToday = lessons.filter(lesson => isAssignmentInDailyPlan(lesson, today) && !isAssignmentCompleted(lesson.status))
  const neverFinished = !lessons.some(lesson => isAssignmentCompleted(lesson.status))
  const nextLesson = pendingToday[0] ?? (neverFinished ? lessons[0] : undefined)
  const firstDayPlan = getFirstDayPlan(firstDayInputFrom({
    progress: queue,
    progressUnavailable: isTargetedReview || loadStatus !== 'ok',
    assignments: lessons,
    hasAssignedPack: lessons.length > 0,
    today,
    practiceHref: nextLesson ? `/play/${nextLesson.id}` : undefined,
  }))
  if (firstDayPlan.active && firstDayPlan.nextStep?.id === 'recall') {
    // The last step of the first day is to meet the phrases again; it never waits on a clock.
    const early = await loadReviewQueue(buildQueue(FIRST_DAY_LEARN_AHEAD_MINUTES))
    if (early.status === 'ok') queue = early.queue
  }

  const initialDueCards = queue.dueCards as unknown as DueCard[]
  const teste = ((params ?? {}) as Record<string, string>).frases
  if (teste) { const T: Record<string, [string, string][]> = { curtas: [['Good morning!', 'Bom dia!'], ['Good night!', 'Boa noite!'], ['Can I have the bill, please?', 'Pode me trazer a conta, por favor?'], ['Please.', 'Por favor.'], ['Where is the nearest bus stop?', 'Onde fica o ponto de ônibus mais próximo?'], ['See you tomorrow.', 'Até amanhã.'], ['Excuse me.', 'Com licença.']], longas: [['If I had known that the meeting would take the whole afternoon, I would have brought something to eat.', 'Se eu soubesse que a reunião ia levar a tarde inteira, eu teria trazido alguma coisa pra comer.'], ['Good night!', 'Boa noite!'], ['Although she had never been abroad before, she handled the whole trip with remarkable calm and good humour.', 'Embora nunca tivesse saído do país, ela conduziu a viagem inteira com uma calma e um bom humor impressionantes.'], ['Please.', 'Por favor.'], ['Internationalization', 'Internacionalização']] }; initialDueCards.splice(0, initialDueCards.length, ...T[teste].map(([en, pt], i) => { const m = queue.dueCards[i % queue.dueCards.length] as unknown as DueCard; return { ...m, card_id: `t${i}`, cards: { ...m.cards, id: `t${i}`, english_phrase: en, portuguese_translation: pt } } as DueCard })) }
  const packCardsByPackId = (queue.packCardsByPackId || {}) as Record<string, Card[]>
  const targetedSessionTitle =
    targetedSource === 'blitz'
      ? 'Revisão do Blitz'
      : targetedSource === 'problem'
        ? 'Revisão de dificuldades'
        : firstDayPlan.active
          ? firstDayPlan.nextStep?.id === 'recall' ? 'As frases voltaram' : 'Suas primeiras frases'
          : undefined

  // The first day has a single round; once it is played, the guide itself says what comes next.
  const roundPlayed = firstDayPlan.active && firstDayPlan.steps.some(step => step.id === 'practice' && step.done)
  const rest: ReviewRestProps = {
    firstDay: firstDayPlan.active,
    nextLesson: nextLesson && !roundPlayed ? { href: `/play/${nextLesson.id}`, name: nextLesson.packs?.name ?? null } : null,
    nextDueAt: queue.nextDueAt,
    dueTomorrow: queue.dueTomorrow,
    neverStudied: queue.introducedBefore === 0 && queue.introducedToday === 0,
  }
  if (params?.mode === 'guided') {
    // Nobody is asked to type a phrase they have never seen: on the first day it is shown first.
    const guidedCards = firstDayPlan.active
      ? initialDueCards.map(card => card.isNew ? { ...card, reviewModes: ['flashcard' as const] } : card)
      : initialDueCards
    return (
      <GuidedReviewClient
        userId={user.id}
        initialDueCards={guidedCards}
        initialStats={buildInitialStats(initialDueCards, queue.sessionLimit || 0)}
        packCardsByPackId={packCardsByPackId}
        sessionTitle={targetedSessionTitle}
        disableStoredSessionRestore={isTargetedReview}
        initialLoadStatus={loadStatus}
        loadErrorMessage={loadErrorMessage}
        rest={rest}
      />
    )
  }
  return (
    <ReviewClient
      userId={user.id}
      initialDueCards={initialDueCards}
      initialStats={buildInitialStats(initialDueCards, queue.sessionLimit || 0)}
      packCardsByPackId={packCardsByPackId}
      sessionTitle={targetedSessionTitle}
      disableStoredSessionRestore={isTargetedReview || firstDayPlan.active}
      initialLoadStatus={loadStatus}
      loadErrorMessage={loadErrorMessage}
      rest={rest}
    />
  )
}
