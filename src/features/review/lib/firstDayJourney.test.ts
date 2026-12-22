import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { firstDayInputFrom, getFirstDayPlan } from '@/features/onboarding/lib/firstDayPlan'
import { buildFirstRound } from '@/features/game/lib/firstRound'
import { getAppDateString } from '@/lib/timezone'
import { planGameSrsWrites, type ExistingReviewRow } from './gameSrsSync'
import { scheduleReview, toSchedulingState } from './learningSteps'
import { REVIEW_GRADE } from './reviewGrades'
import { FIRST_DAY_LEARN_AHEAD_MINUTES, getReviewQueueForUser, getReviewQueueSummaryForUser } from './reviewQueue'

/**
 * O caminho que falhou em 21/12: conta nova, pack escolhido na introdução, toque em "Começar".
 * As regras são as de verdade; só o banco é de mentira.
 */
type Row = Record<string, unknown>
const USER = 'aluno'
const PACK = { id: 'pack-1', name: 'Cumprimentos e cortesia', level: 'A1', curriculum_position: 1 }

function database(tables: Record<string, Row[]>) {
  return { from: (table: string) => ({ select: () => {
    let rows = tables[table] ?? []
    const query = {
      eq(column: string, value: unknown) { rows = rows.filter(row => row[column] === value); return query },
      in(column: string, values: unknown[]) { rows = rows.filter(row => values.includes(row[column])); return query },
      order: () => query,
      then: (resolve: (value: { data: Row[]; error: null }) => unknown) => Promise.resolve({ data: rows, error: null }).then(resolve),
    }
    return query
  } }) } as unknown as Parameters<typeof getReviewQueueForUser>[0]
}

function newLearner(lessonDate = getAppDateString()) {
  const cards: Row[] = Array.from({ length: 9 }, (_, index) => ({
    id: `card-${index + 1}`, pack_id: PACK.id, english_phrase: `Phrase ${index + 1}`, portuguese_translation: `Frase ${index + 1}`,
    audio_url: `https://audio.example/${index}.mp3`, curriculum_position: index + 1, created_at: '2026-11-01T00:00:00Z', packs: PACK,
  }))
  const assignments: Row[] = [{ id: 'lesson-1', user_id: USER, pack_id: PACK.id, status: 'pending', assigned_date: lessonDate }]
  const card_reviews: Row[] = []
  const db = database({ cards, assignments, card_reviews, packs: [], user_onboarding: [{ user_id: USER, daily_goal_minutes: 5 }] })

  const answer = (cardId: string, quality: number) => {
    const row = card_reviews.find(item => item.card_id === cardId)
    const next = scheduleReview(quality, toSchedulingState(row ? row as never : { isNew: true }))
    const now = new Date()
    const saved = {
      user_id: USER, card_id: cardId, pack_id: PACK.id, quality, lapses: 0,
      cards: cards.find(card => card.id === cardId), packs: PACK,
      review_date: now.toISOString(), next_review_date: new Date(now.getTime() + next.intervalMinutes * 60_000).toISOString(),
      first_reviewed_at: row?.first_reviewed_at ?? now.toISOString(), total_reviews: Number(row?.total_reviews ?? 0) + 1,
      interval_days: next.intervalDays, ease_factor: next.easeFactor, repetitions: next.repetitions, learning_step: next.learningStep,
    }
    if (row) Object.assign(row, saved); else card_reviews.push(saved)
  }
  const plan = async () => {
    const progress = await getReviewQueueSummaryForUser(db, USER)
    return getFirstDayPlan(firstDayInputFrom({ progress, assignments: assignments as never, hasAssignedPack: true, today: getAppDateString(), practiceHref: '/play/lesson-1' }))
  }
  const queue = (learnAheadMinutes?: number) => getReviewQueueForUser(db, USER, { userLevel: 'A1', learnAheadMinutes })
  const playRound = (missed: string[] = []) => {
    const seen = new Set(card_reviews.map(row => String(row.card_id)))
    const round = buildFirstRound(cards as { id: string; audio_url: string }[], seen)
    for (const write of planGameSrsWrites({
      userId: USER, now: new Date(), packIdByCardId: new Map(cards.map(card => [String(card.id), PACK.id])),
      existingByCardId: new Map(card_reviews.map(row => [String(row.card_id), row as unknown as ExistingReviewRow])),
      missedCardIds: missed, correctCardIds: round.cards.map(card => card.id),
    })) Object.assign(card_reviews.find(row => row.card_id === write.card_id)!, write)
    assignments[0].status = 'completed'
    return round
  }
  return { assignments, card_reviews, answer, plan, queue, playRound }
}

const minutes = (count: number) => vi.setSystemTime(Date.now() + count * 60_000)

describe('o primeiro dia de ponta a ponta', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-21T22:00:00.000Z')) })
  afterEach(() => { vi.useRealTimers() })

  it('do primeiro toque ao último passo, nenhuma tela vazia', async () => {
    const learner = newLearner()
    expect((await learner.plan()).nextStep).toMatchObject({ id: 'learn', href: '/review' })

    const first = await learner.queue()
    expect(first.dueCards.map(card => card.card_id)).toEqual(['card-1', 'card-2', 'card-3', 'card-4', 'card-5'])
    for (const card of first.dueCards) learner.answer(String(card.card_id), REVIEW_GRADE.GOOD)
    minutes(2)

    expect((await learner.plan()).nextStep).toMatchObject({ id: 'practice', href: '/play/lesson-1' })
    const round = learner.playRound(['card-2'])
    expect(new Set(Object.values(round.modes))).toEqual(new Set(['multiple_choice', 'listening', 'typing', 'speaking']))
    minutes(2)

    expect((await learner.plan()).nextStep?.id).toBe('recall')
    // Pelo relógio só a frase errada voltaria agora; o último passo traz as cinco.
    expect((await learner.queue()).dueCards).toHaveLength(1)
    const recall = await learner.queue(FIRST_DAY_LEARN_AHEAD_MINUTES)
    expect(recall.dueCards).toHaveLength(5)
    expect(recall.newCards).toBe(0)
    for (const card of recall.dueCards) learner.answer(String(card.card_id), REVIEW_GRADE.GOOD)

    expect(await learner.plan()).toMatchObject({ complete: true, active: false })
  })

  it('no dia seguinte volta para revisar e recebe o resto do pack, sem "Dia 1" de novo', async () => {
    const learner = newLearner()
    for (const card of (await learner.queue()).dueCards) learner.answer(String(card.card_id), REVIEW_GRADE.GOOD)
    learner.playRound()
    for (const card of (await learner.queue(FIRST_DAY_LEARN_AHEAD_MINUTES)).dueCards) learner.answer(String(card.card_id), REVIEW_GRADE.GOOD)
    minutes(25 * 60)

    expect((await learner.plan()).active).toBe(false)
    const queue = await learner.queue()
    expect(queue.dueToday).toBe(5)
    expect(queue.newCards).toBe(4)
  })

  it('quem parou no meio do primeiro dia também tem o que estudar no dia seguinte', async () => {
    const learner = newLearner()
    for (const card of (await learner.queue()).dueCards.slice(0, 2)) learner.answer(String(card.card_id), REVIEW_GRADE.GOOD)
    minutes(24 * 60)
    expect((await learner.plan()).active).toBe(false)
    const queue = await learner.queue()
    expect(queue.dueToday).toBe(2)
    expect(queue.newCards).toBe(5)
  })

  it('conta antiga que nunca estudou começa pelo mesmo caminho', async () => {
    const learner = newLearner('2026-11-24')
    expect((await learner.plan()).nextStep?.id).toBe('learn')
    expect((await learner.queue()).newCards).toBe(5)
  })

  it('tudo "Fácil" no primeiro passo não deixa um último passo impossível', async () => {
    const learner = newLearner()
    for (const card of (await learner.queue()).dueCards) learner.answer(String(card.card_id), REVIEW_GRADE.EASY)
    learner.playRound()
    expect(await learner.plan()).toMatchObject({ complete: true, active: false })
  })

  it('depois da primeira lição concluída, lição nova só chega na Revisão quando for feita', async () => {
    const learner = newLearner()
    learner.playRound()
    learner.assignments.push({ id: 'lesson-2', user_id: USER, pack_id: 'pack-2', status: 'pending', assigned_date: getAppDateString() })
    const queue = await learner.queue()
    expect(queue.dueCards.every(card => card.pack_id === PACK.id)).toBe(true)
  })
})
