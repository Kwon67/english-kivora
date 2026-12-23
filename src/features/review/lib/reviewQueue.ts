import { isLeech } from '@/features/review/lib/leech'
import { isAssignmentCompleted } from '@/features/game/lib/assignmentStatus'
import { isAheadIntroduction } from '@/features/continuous/lib/schedule'
import { getAppDateString, shiftAppDate } from '@/lib/timezone'

export const DEFAULT_DAILY_NEW_CARDS_LIMIT = 10
export const DEFAULT_REVIEW_SESSION_CARD_LIMIT = 10

/**
 * Teto de revisões por DIA, distinto do tamanho de uma sessão.
 *
 * Os dois eram a mesma coisa: `sessionCapacity` fazia `sessionLimit - dailyCardsReviewed`, então
 * o limite de 10 — que existe para uma sessão não virar uma maratona — funcionava como orçamento
 * do dia inteiro. Passou de 10 respostas, a tela de revisão ficava vazia até a meia-noite, mesmo
 * com cards vencidos esperando.
 *
 * Pior que o incômodo: num baralho que vence mais de 10 cards por dia, o atraso só podia crescer.
 * Era catraca de mão única, e foi assim que se acumularam 88 vencidos com o mais antigo de 48
 * dias, enquanto a fila reportava "tudo em dia".
 *
 * Agora a sessão continua tendo 10 cards, e terminar uma libera a próxima até este teto diário.
 */
export const DEFAULT_DAILY_REVIEW_LIMIT = 120

import {
  rankCards,
  type CardReasonTag,
  type CardSignal,
} from '@/features/learning/lib/cardIntelligence'
import { getCefrLevelWeight, normalizePackLevel, type LearnerCefrLevel } from '@/features/cefr/lib/cefrLevels'

type SupabaseLike = {
  from: (table: string) => {
    select: (query: string) => {
      eq: (column: string, value: string) => unknown
      in: (column: string, values: string[]) => {
        order: (column: string, options?: { ascending?: boolean }) => unknown
      }
    }
  }
}

type ReviewRow = {
  id: string
  card_id: string
  pack_id: string
  review_date: string
  next_review_date: string
  interval_days: number
  ease_factor: number
  repetitions: number
  learning_step: number | null
  lapses: number | null
  total_reviews: number
  quality?: number | null
  first_reviewed_at?: string | null
  cards: Record<string, unknown>
  packs: Record<string, unknown>
}

type CardRow = {
  id: string
  pack_id: string
  created_at: string
  [key: string]: unknown
}

type ReviewSummaryRow = Pick<ReviewRow, 'card_id' | 'review_date' | 'next_review_date' | 'total_reviews' | 'lapses' | 'quality' | 'first_reviewed_at' | 'learning_step' | 'cards'>

const MS_PER_DAY = 24 * 60 * 60 * 1000

export const MIN_DAILY_NEW_PHRASES = 3
export const MAX_DAILY_NEW_PHRASES = 15

/** Ponto de partida pela meta de minutos que o aluno escolheu no cadastro (5, 10 ou 15). */
function baseNewPhrasesForGoal(dailyGoalMinutes?: number | null): number {
  if (dailyGoalMinutes == null || !Number.isFinite(dailyGoalMinutes)) return 8
  if (dailyGoalMinutes <= 5) return 5
  if (dailyGoalMinutes <= 10) return 8
  return 12
}

/**
 * Quantas frases novas o aluno recebe hoje, de 3 a 15, sem ninguém do admin decidir.
 *
 * Parte da meta de minutos e ajusta pelo que o aluno mostrou: quem erra muito ou tem muita revisão
 * vencida recebe pouco material novo (os erros voltam primeiro), quem acerta e aparece quase todo
 * dia recebe mais. Os primeiros dias ficam curtos de propósito: o objetivo ali é a pessoa voltar.
 */
export function getDailyNewPhraseLimit(input: {
  reviews: Pick<ReviewSummaryRow, 'review_date' | 'total_reviews' | 'quality' | 'next_review_date'>[]
  dailyGoalMinutes?: number | null
  now?: Date
}): number {
  const now = input.now ?? new Date()
  const nowMs = now.getTime()
  const today = getAppDateString(now)
  let limit = baseNewPhrasesForGoal(input.dailyGoalMinutes)

  const reviewed = input.reviews.filter(review => review.total_reviews > 0)
  if (reviewed.length < 10) return Math.max(MIN_DAILY_NEW_PHRASES, Math.min(limit, 5))

  const recent = reviewed.filter(review => typeof review.quality === 'number')
    .sort((a, b) => new Date(b.review_date).getTime() - new Date(a.review_date).getTime()).slice(0, 20)
  if (recent.length >= 10) {
    const accuracy = recent.filter(review => (review.quality ?? 0) >= 3).length / recent.length
    if (accuracy < 0.6) return MIN_DAILY_NEW_PHRASES
    if (accuracy < 0.75) limit -= 3
    else if (accuracy >= 0.9 && recent.length >= 20) limit += 2
  }

  // Constância: dias distintos com resposta nos últimos 7 (pela data da última resposta de cada frase).
  const weekStart = shiftAppDate(today, -6)
  const activeDays = new Set(
    reviewed.map(review => getAppDateString(review.review_date)).filter(day => day >= weekStart && day <= today)
  ).size
  if (activeDays >= 5) limit += 2
  else if (activeDays <= 1) limit -= 2

  // Revisão vencida acumulada: as frases que escapam vêm antes de material novo.
  const dueBacklog = reviewed.filter(review => new Date(review.next_review_date).getTime() <= nowMs).length
  if (dueBacklog >= 40) return MIN_DAILY_NEW_PHRASES
  if (dueBacklog >= 20) limit -= 3

  return Math.max(MIN_DAILY_NEW_PHRASES, Math.min(MAX_DAILY_NEW_PHRASES, limit))
}

function adaptiveNewLimit(reviews: ReviewSummaryRow[], requested?: number, dailyGoalMinutes?: number | null): number {
  if (requested !== undefined) return Math.max(0, requested)
  return getDailyNewPhraseLimit({ reviews, dailyGoalMinutes })
}

/** A meta de minutos do cadastro. Sem ela (ou se a consulta falhar), a dose usa o padrão de 10 minutos. */
async function loadDailyGoalMinutes(supabase: SupabaseLike, userId: string): Promise<number | null> {
  try {
    const result = await (supabase.from('user_onboarding').select('daily_goal_minutes').eq('user_id', userId) as PromiseLike<{
      data: { daily_goal_minutes?: number | null }[] | { daily_goal_minutes?: number | null } | null
    }>)
    const row = Array.isArray(result?.data) ? result.data[0] : result?.data
    const value = row?.daily_goal_minutes
    return typeof value === 'number' ? value : null
  } catch {
    return null
  }
}

function isRepeatedLearningDue(review: ReviewSummaryRow, today: string): boolean {
  return review.learning_step != null && review.total_reviews > 0 && getAppDateString(review.review_date) === today
}

/**
 * Traduz a linha de revisão para o vocabulário do modelo do aluno.
 *
 * Tudo o que o modelo precisa já vinha nesta consulta — facilidade, lapsos, agendamento e o pack
 * com o nível. O que faltava era alguém olhar: a fila ordenava por `next_review_date` e cortava os
 * primeiros, então entre cinquenta cards vencidos entravam os mais antigos, não os que a pessoa
 * está prestes a perder.
 */
function toCardSignal(review: ReviewRow, nowMs: number): CardSignal {
  const packLevel = (review.packs as { level?: string | null } | null)?.level ?? null

  return {
    cardId: review.card_id,
    packId: review.pack_id,
    packLevel,
    isNew: false,
    lapses: Number(review.lapses ?? 0),
    easeFactor: Number(review.ease_factor ?? 2.5),
    repetitions: Number(review.repetitions ?? 0),
    // A fila não carrega os erros de partida; a fragilidade aqui vem de lapso e facilidade, que
    // são o registro do próprio SRS sobre o que falhou.
    recentErrors: 0,
    daysSinceSeen: (nowMs - new Date(review.review_date).getTime()) / MS_PER_DAY,
    daysOverdue: (nowMs - new Date(review.next_review_date).getTime()) / MS_PER_DAY,
  }
}

function positionOf(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : Number.POSITIVE_INFINITY
}

/** Ordem do curso para frases novas: lição (pack) primeiro, depois a frase dentro dela. */
export function compareCurriculumOrder(a: CardRow | undefined, b: CardRow | undefined): number {
  if (!a || !b) return 0
  const packA = a.packs as { curriculum_position?: unknown; created_at?: unknown } | null | undefined
  const packB = b.packs as { curriculum_position?: unknown; created_at?: unknown } | null | undefined
  const byPack = positionOf(packA?.curriculum_position) - positionOf(packB?.curriculum_position)
  if (byPack !== 0 && !Number.isNaN(byPack)) return byPack
  if (a.pack_id !== b.pack_id) {
    const byPackDate = String(packA?.created_at ?? '').localeCompare(String(packB?.created_at ?? ''))
    if (byPackDate !== 0) return byPackDate
    return a.pack_id.localeCompare(b.pack_id)
  }
  const byCard = positionOf(a.curriculum_position) - positionOf(b.curriculum_position)
  if (byCard !== 0 && !Number.isNaN(byCard)) return byCard
  return String(a.created_at).localeCompare(String(b.created_at))
}

function toNewCardSignal(card: CardRow, nowMs: number): CardSignal {
  const packLevel = (card.packs as { level?: string | null } | null)?.level ?? null
  void nowMs

  return {
    cardId: card.id,
    packId: card.pack_id,
    packLevel,
    isNew: true,
    lapses: 0,
    easeFactor: 2.5,
    repetitions: 0,
    recentErrors: 0,
    daysSinceSeen: 0,
    daysOverdue: -999,
  }
}

export type ReviewQueueCard = ReviewRow & {
  isNew?: boolean
  cards: Record<string, unknown>
  packs: Record<string, unknown>
  /** Por que ESTA frase entrou na sessão de hoje. Vai para a tela. */
  selectionReason?: string
  selectionTag?: CardReasonTag
}

export type ReviewQueueSummary = {
  dueToday: number
  dueTomorrow: number
  newCards: number
  totalDue: number
  totalBacklogDue: number
  deferredDue: number
  totalReviews: number
  /** Cards da rotina que o usuário nunca viu. É o combustível de material novo. */
  unseenInRoutine: number
  introducedToday: number
  newCardsLimit: number
  sessionLimit: number
  dailyCardsReviewed: number
  /** Frases que o aluno conheceu em algum dia anterior. Zero = hoje é o primeiro dia de estudo. */
  introducedBefore: number
  /** Frases de hoje que voltaram e foram lembradas. */
  recalledToday: number
  /** Frases respondidas hoje que ainda voltam hoje (passos de 1 e 10 minutos). */
  learningToday: number
  /** Quando a próxima frase já estudada volta, se nada estiver vencido agora. */
  nextDueAt: string | null
}

/** Quanto antes da hora uma frase em aprendizado pode voltar no último passo do primeiro dia. */
export const FIRST_DAY_LEARN_AHEAD_MINUTES = 20

type ProgressRow = Pick<ReviewSummaryRow, 'review_date' | 'next_review_date' | 'total_reviews' | 'quality' | 'first_reviewed_at' | 'learning_step' | 'lapses'>

/**
 * O que as revisões provam sobre o dia de hoje, na mesma conta para a home e para a Revisão.
 *
 * "Lembrada hoje" exige uma segunda resposta certa: `dailyCardsReviewed - introducedToday` parecia
 * medir isso, mas cada frase tem uma linha só, então no primeiro dia a diferença era sempre zero e
 * o terceiro passo nunca se completava.
 */
export function summarizeDayProgress(reviews: ProgressRow[], now = new Date()) {
  const today = getAppDateString(now)
  const nowMs = now.getTime()
  const answered = reviews.filter(review => review.total_reviews > 0)
  const answeredToday = answered.filter(review => getAppDateString(review.review_date) === today && !isAheadIntroduction(review))
  const upcoming = answered
    .filter(review => !isLeech(review.lapses, review.quality))
    .map(review => new Date(review.next_review_date).getTime())
    .filter(time => time > nowMs)
  return {
    introducedBefore: answered.filter(review => getAppDateString(review.first_reviewed_at ?? review.review_date) < today).length,
    recalledToday: answeredToday.filter(review => review.total_reviews > 1 && (review.quality ?? 0) >= 3).length,
    learningToday: answeredToday.filter(review => review.learning_step != null).length,
    nextDueAt: upcoming.length > 0 ? new Date(Math.min(...upcoming)).toISOString() : null,
  }
}

export async function getEligiblePackIdsForUser(supabase: SupabaseLike, userId: string) {
  const [assigned, owned] = await Promise.all([
    supabase.from('assignments').select('pack_id,status').eq('user_id', userId),
    supabase.from('packs').select('id').eq('owner_id', userId),
  ]) as { data: Record<string, unknown>[] | null; error: { message: string } | null }[]
  if (assigned.error || owned.error) throw new Error(assigned.error?.message || owned.error?.message)
  // Personal vocabulary enters SRS immediately; curriculum still requires completion.
  // A learner who has not finished any lesson yet is the exception: their first lesson IS where the
  // phrases come from, so waiting for it to be completed left a brand new account with "Tudo em dia".
  const lessons = (assigned.data || []).filter(row => row.pack_id)
  const completedLessons = lessons.filter(row => isAssignmentCompleted(String(row.status ?? '')))
  return [...new Set([
    ...(completedLessons.length > 0 ? completedLessons : lessons).map(row => String(row.pack_id)),
    ...(owned.data || []).filter(row => row.id).map(row => String(row.id)),
  ])]
}

export async function getReviewQueueForUser(
  supabase: SupabaseLike,
  userId: string,
  options?: {
    newCardsLimit?: number
    sessionLimit?: number
    dailyReviewLimit?: number
    /** Nível CEFR do aluno: usado para escolher material novo e desempatar vencidos. */
    userLevel?: LearnerCefrLevel | null
    /** Meta de minutos do cadastro. Quando ausente, é lida de user_onboarding. */
    dailyGoalMinutes?: number | null
    /** Adianta as frases em aprendizado de hoje que voltam neste intervalo. */
    learnAheadMinutes?: number
  }
) {
  // Starts now and is only needed further down: it does not depend on the cards.
  const goalRead = options?.newCardsLimit !== undefined ? null
    : options?.dailyGoalMinutes !== undefined ? options.dailyGoalMinutes : loadDailyGoalMinutes(supabase, userId)
  const sessionLimit = Math.min(options?.sessionLimit ?? DEFAULT_REVIEW_SESSION_CARD_LIMIT, DEFAULT_REVIEW_SESSION_CARD_LIMIT)
  const dailyReviewLimit = Math.max(options?.dailyReviewLimit ?? DEFAULT_DAILY_REVIEW_LIMIT, sessionLimit)
  const today = getAppDateString()
  const tomorrow = shiftAppDate(today, 1)

  const eligiblePackIds = await getEligiblePackIdsForUser(supabase, userId)

  // Cards already started (card_reviews) must always be honored, even if the
  // pack that introduced them is no longer "eligible" (unassigned/reset) —
  // otherwise due reviews the user already started silently vanish forever.
  // Only *new* cards require an eligible pack.
  const [{ data: reviewRows, error: reviewError }, { data: eligibleCards, error: cardsError }] =
    eligiblePackIds.length > 0
      ? ((await Promise.all([
          supabase
            .from('card_reviews')
            .select('id,card_id,pack_id,review_date,next_review_date,interval_days,ease_factor,repetitions,learning_step,lapses,quality,total_reviews,first_reviewed_at,cards(id,created_at,english_phrase,portuguese_translation,pack_id,audio_url,curriculum_position),packs(*)')
            .eq('user_id', userId),
          supabase
            .from('cards')
            .select('id,created_at,english_phrase,portuguese_translation,pack_id,audio_url,curriculum_position,packs(*)')
            .in('pack_id', eligiblePackIds)
            .order('created_at', { ascending: true }),
        ])) as [
          { data: Record<string, unknown>[] | null; error: { message: string } | null },
          { data: Record<string, unknown>[] | null; error: { message: string } | null },
        ])
      : [
          (await supabase
            .from('card_reviews')
            .select('id,card_id,pack_id,review_date,next_review_date,interval_days,ease_factor,repetitions,learning_step,lapses,quality,total_reviews,first_reviewed_at,cards(id,created_at,english_phrase,portuguese_translation,pack_id,audio_url,curriculum_position),packs(*)')
            .eq('user_id', userId)) as {
            data: Record<string, unknown>[] | null
            error: { message: string } | null
          },
          { data: [], error: null },
        ]

  if (reviewError) throw new Error(reviewError.message)
  if (cardsError) throw new Error(cardsError.message)

  const reviews = ((reviewRows || []) as unknown as ReviewRow[]).sort(
    (a, b) => new Date(a.next_review_date).getTime() - new Date(b.next_review_date).getTime()
  )
  const dailyGoalMinutes = await goalRead
  const newCardsLimit = adaptiveNewLimit(reviews, options?.newCardsLimit, dailyGoalMinutes)
  const introducedToday = reviews.filter(
    (review) => Boolean(review.first_reviewed_at ? getAppDateString(review.first_reviewed_at) === today : review.total_reviews === 1 && getAppDateString(review.review_date) === today)
  ).length
  // Frase conhecida no modo contínuo só começa a contar quando passa pela Revisão.
  const dailyCardsReviewed = reviews.filter(
    (review) => review.total_reviews > 0 && getAppDateString(review.review_date) === today && !isAheadIntroduction(review)
  ).length
  // Sessão e dia são tetos diferentes: a sessão limita uma sentada, o diário limita o total.
  const sessionCapacity = Math.min(sessionLimit, Math.max(dailyReviewLimit - dailyCardsReviewed, 0))
  const availableNewCardsToday = Math.max(newCardsLimit - introducedToday, 0)
  const nowMs = Date.now()
  const reviewedCardIds = new Set(reviews.map((row) => row.card_id))
  // Scheduled rows with no answers are introductions, not previously studied cards.
  const scheduledNew = reviews.filter(row => row.total_reviews === 0 && row.cards && new Date(row.next_review_date).getTime() <= nowMs)
  const newCardsPool = [
    ...scheduledNew.map(row => ({ ...row.cards, id: row.card_id, pack_id: row.pack_id, created_at: String(row.cards.created_at ?? ''), packs: row.packs })),
    ...((eligibleCards || []) as unknown as CardRow[]).filter((card) => !reviewedCardIds.has(card.id)),
  ]

  // Gate on the timestamp, not the calendar date. `next_review_date` is TIMESTAMPTZ, but this
  // used to compare `getAppDateString(...) <= today`, so anything scheduled later *today* was
  // already "due". That made sub-day learning steps impossible: a card sent back in 1 minute
  // shared today's date and returned instantly, over and over, inside the same session.
  // Leech fora da fila automática: insistir na mesma forma não está funcionando, e cada volta dele
  // ocupa uma vaga que outro card usaria. Ele NÃO some — segue no baralho e aparece em
  // Dificuldades, onde dá para atacá-lo de outro jeito.
  const dueReviews = reviews.filter(
    (review) => review.total_reviews > 0 && !isLeech(review.lapses, review.quality) && new Date(review.next_review_date).getTime() <= nowMs
  )
  // A escolha de QUAIS vencidos entram na sessão, quando há mais vencidos que vagas. Antes era
  // `slice` sobre a ordem de agendamento: os mais antigos ganhavam a vaga, mesmo que fossem os
  // fáceis. Agora entra o que está escapando — lapso alto, facilidade baixa, muito atraso — e
  // packs diferentes se intercalam para a sessão não virar um pack só.
  const rankedDue = rankCards(
    dueReviews.map((review) => toCardSignal(review, nowMs)),
    { userLevel: options?.userLevel ?? null, mode: 'review' }
  )
  const reasonByCard = new Map(rankedDue.map((item) => [item.signal.cardId, item]))
  const dueByCard = new Map(dueReviews.map((review) => [review.card_id, review]))
  const orderedDue = rankedDue.map(item => dueByCard.get(item.signal.cardId)).filter((review): review is ReviewRow => Boolean(review))
  const learningDue = orderedDue.filter(review => isRepeatedLearningDue(review, today)).slice(0, sessionLimit)
  const otherDue = orderedDue.filter(review => !isRepeatedLearningDue(review, today))
    .slice(0, Math.min(sessionCapacity, sessionLimit - learningDue.length))
  const readyReviews = [...learningDue, ...otherDue]
  const availableNewCardSlots = Math.min(sessionLimit - readyReviews.length, Math.max(0, sessionCapacity - otherDue.length))
  // Material novo também deixa de ser "os primeiros por data de criação": entra o que melhor
  // encaixa no nível da pessoa, intercalado entre packs.
  const rankedNew = rankCards(
    newCardsPool.map((card) => toNewCardSignal(card, nowMs)),
    { userLevel: options?.userLevel ?? null, mode: 'review' }
  )
  const newByCard = new Map(newCardsPool.map((card) => [card.id, card]))
  // Antes do teste de nível ou no A1, quem está começando segue o curso na ordem: primeiro o nível
  // mais fácil, depois a lição (pack) na ordem do currículo e, dentro dela, frase por frase.
  if (!options?.userLevel || options.userLevel === 'A1') {
    rankedNew.sort((a, b) => {
      const byLevel = getCefrLevelWeight(normalizePackLevel(a.signal.packLevel)) - getCefrLevelWeight(normalizePackLevel(b.signal.packLevel))
      if (byLevel !== 0) return byLevel
      return compareCurriculumOrder(newByCard.get(a.signal.cardId), newByCard.get(b.signal.cardId))
    })
  }
  const newCards = rankedNew
    .slice(0, Math.min(availableNewCardsToday, availableNewCardSlots))
    .map((item) => newByCard.get(item.signal.cardId))
    .filter((card): card is CardRow => Boolean(card))
  // Only the first day's last step asks for this. Everywhere else a phrase waits for its own time.
  const learnAheadUntil = nowMs + (options?.learnAheadMinutes ?? 0) * 60_000
  const learnAhead = options?.learnAheadMinutes
    ? reviews.filter(review => {
        const next = new Date(review.next_review_date).getTime()
        return isRepeatedLearningDue(review, today) && next > nowMs && next <= learnAheadUntil
      }).slice(0, Math.max(0, sessionLimit - readyReviews.length - newCards.length))
    : []
  const sessionDueReviews = [...readyReviews, ...learnAhead]
  // Still calendar-based on purpose: this is a "what lands tomorrow" preview, not a due check.
  const dueTomorrow = reviews.filter((review) => getAppDateString(review.next_review_date) === tomorrow).length
  const totalReviews = reviews.reduce((sum, review) => sum + (review.total_reviews || 0), 0)
  const totalBacklogDue = dueReviews.length + Math.min(availableNewCardsToday, newCardsPool.length)
  const totalDue = sessionDueReviews.length + newCards.length

  return {
    dueCards: [
      ...sessionDueReviews.map((review) => ({
        ...review,
        selectionReason: reasonByCard.get(review.card_id)?.reason,
        selectionTag: reasonByCard.get(review.card_id)?.reasonTag,
      })),
      ...newCards.map((card) => ({
        ...card,
        card_id: card.id,
        cards: card,
        packs: (card.packs as Record<string, unknown>) || {},
        selectionReason: 'Frase nova, ainda não vista por você',
        selectionTag: 'material-novo' as CardReasonTag,
        isNew: true,
        interval_days: 0,
        ease_factor: 2.5,
        repetitions: 0,
        learning_step: 0,
        lapses: 0,
        total_reviews: 0,
      })),
    ],
    dueToday: sessionDueReviews.length,
    dueTomorrow,
    newCards: newCards.length,
    totalDue,
    totalBacklogDue,
    deferredDue: Math.max(totalBacklogDue - totalDue, 0),
    totalReviews,
    unseenInRoutine: newCardsPool.length,
    introducedToday,
    newCardsLimit,
    sessionLimit,
    dailyCardsReviewed,
    ...summarizeDayProgress(reviews),
  }
}

export async function getReviewQueueSummaryForUser(
  supabase: SupabaseLike,
  userId: string,
  options?: { newCardsLimit?: number; sessionLimit?: number; dailyReviewLimit?: number; dailyGoalMinutes?: number | null }
): Promise<ReviewQueueSummary> {
  // Starts now and is only needed further down: it does not depend on the cards.
  const goalRead = options?.newCardsLimit !== undefined ? null
    : options?.dailyGoalMinutes !== undefined ? options.dailyGoalMinutes : loadDailyGoalMinutes(supabase, userId)
  const sessionLimit = Math.min(options?.sessionLimit ?? DEFAULT_REVIEW_SESSION_CARD_LIMIT, DEFAULT_REVIEW_SESSION_CARD_LIMIT)
  const dailyReviewLimit = Math.max(options?.dailyReviewLimit ?? DEFAULT_DAILY_REVIEW_LIMIT, sessionLimit)
  const today = getAppDateString()
  const tomorrow = shiftAppDate(today, 1)

  const eligiblePackIds = await getEligiblePackIdsForUser(supabase, userId)

  // Same reasoning as getReviewQueueForUser: honor already-started reviews
  // regardless of current pack eligibility, only gate *new* cards on it.
  const [{ data: reviewRows, error: reviewError }, { data: eligibleCards, error: cardsError }] =
    eligiblePackIds.length > 0
      ? ((await Promise.all([
          supabase
            .from('card_reviews')
            .select('card_id,pack_id,review_date,next_review_date,total_reviews,lapses,quality,first_reviewed_at,learning_step,cards(id)')
            .eq('user_id', userId),
          supabase
            .from('cards')
            .select('id,pack_id,created_at')
            .in('pack_id', eligiblePackIds)
            .order('created_at', { ascending: true }),
        ])) as [
          { data: Record<string, unknown>[] | null; error: { message: string } | null },
          { data: Record<string, unknown>[] | null; error: { message: string } | null },
        ])
      : [
          (await supabase
            .from('card_reviews')
            .select('card_id,pack_id,review_date,next_review_date,total_reviews,lapses,quality,first_reviewed_at,learning_step,cards(id)')
            .eq('user_id', userId)) as {
            data: Record<string, unknown>[] | null
            error: { message: string } | null
          },
          { data: [], error: null },
        ]

  if (reviewError) throw new Error(reviewError.message)
  if (cardsError) throw new Error(cardsError.message)

  const reviews = ((reviewRows || []) as unknown as ReviewSummaryRow[]).sort(
    (a, b) => new Date(a.next_review_date).getTime() - new Date(b.next_review_date).getTime()
  )
  const dailyGoalMinutes = await goalRead
  const newCardsLimit = adaptiveNewLimit(reviews, options?.newCardsLimit, dailyGoalMinutes)
  const introducedToday = reviews.filter(
    (review) => Boolean(review.first_reviewed_at ? getAppDateString(review.first_reviewed_at) === today : review.total_reviews === 1 && getAppDateString(review.review_date) === today)
  ).length
  // Frase conhecida no modo contínuo só começa a contar quando passa pela Revisão.
  const dailyCardsReviewed = reviews.filter(
    (review) => review.total_reviews > 0 && getAppDateString(review.review_date) === today && !isAheadIntroduction(review)
  ).length
  // Sessão e dia são tetos diferentes: a sessão limita uma sentada, o diário limita o total.
  const sessionCapacity = Math.min(sessionLimit, Math.max(dailyReviewLimit - dailyCardsReviewed, 0))
  const availableNewCardsToday = Math.max(newCardsLimit - introducedToday, 0)
  const nowMs = Date.now()
  const reviewedCardIds = new Set(reviews.map((row) => row.card_id))
  const scheduledNew = reviews.filter(row => row.total_reviews === 0 && row.cards && new Date(row.next_review_date).getTime() <= nowMs)
  const newCardsPool = [...scheduledNew, ...((eligibleCards || []) as unknown as CardRow[]).filter((card) => !reviewedCardIds.has(card.id))]
  // Same timestamp gate as the session query above — the summary must agree with it, otherwise
  // Home advertises cards the review screen will not serve.
  const dueReviews = reviews.filter(
    (review) => review.total_reviews > 0 && !isLeech(review.lapses, review.quality) && new Date(review.next_review_date).getTime() <= nowMs
  )
  const learningDue = Math.min(dueReviews.filter(review => isRepeatedLearningDue(review, today)).length, sessionLimit)
  const otherDue = Math.min(dueReviews.filter(review => !isRepeatedLearningDue(review, today)).length, sessionCapacity, sessionLimit - learningDue)
  const dueToday = learningDue + otherDue
  const availableNewCardSlots = Math.min(sessionLimit - dueToday, Math.max(0, sessionCapacity - otherDue))
  const newCards = Math.min(availableNewCardsToday, availableNewCardSlots, newCardsPool.length)
  const dueTomorrow = reviews.filter((review) => getAppDateString(review.next_review_date) === tomorrow).length
  const totalReviews = reviews.reduce((sum, review) => sum + (review.total_reviews || 0), 0)
  const totalBacklogDue = dueReviews.length + Math.min(availableNewCardsToday, newCardsPool.length)
  const totalDue = dueToday + newCards

  return {
    dueToday,
    dueTomorrow,
    newCards,
    totalDue,
    totalBacklogDue,
    deferredDue: Math.max(totalBacklogDue - totalDue, 0),
    totalReviews,
    unseenInRoutine: newCardsPool.length,
    introducedToday,
    newCardsLimit,
    sessionLimit,
    dailyCardsReviewed,
    ...summarizeDayProgress(reviews),
  }
}
