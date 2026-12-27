import { describe, expect, it } from 'vitest'
import type { StudyDay } from '@/features/study/lib/studyQuality'
import { scheduleReview, toSchedulingState } from '@/features/review/lib/learningSteps'
import { REVIEW_GRADE } from '@/features/review/lib/reviewGrades'
import { summarizeDayProgress } from '@/features/review/lib/reviewQueue'
import { getAppDateString, getAppDayStartUtcIso, shiftAppDate } from '@/lib/timezone'
import { describeAhead, isContinuousOpen } from './ahead'
import { emptyDay, isMastered, readDay, recordMeeting, recordTry, writeDay, type DayLog } from './dayLog'
import { resolveExamInvite } from './examInvite'
import { lessonLimit, spreadReturns, upcomingLoad } from './limit'
import { EMPTY_SAVE, mergeSaves, readOutbox, writeOutbox } from './outbox'
import { buildRound, buildSpeakingRound, CHALLENGE_EVERY, isChallengeRound, ROUND_SIZE, secondChance, SPEAK_PER_ROUND, type Round } from './round'
import { isAheadIntroduction, planContinuousWrites, returnsByDay, type ReviewVersion } from './schedule'
import { advance, answerStep, freshLeft, growPool, isOver, makeFormatsOf, meetPhrase, startSession, summarize, withoutSaved, withoutSpeech, type Session } from './session'
import type { ContinuousOffer, ContinuousPhrase } from './types'

const today = '2026-12-23'
const now = new Date('2026-12-23T22:00:00.000Z')
const SENTENCES = ['I drink coffee every morning', 'She works at the hospital', 'We live near the beach', 'My brother plays the guitar', 'They have two small dogs', 'He opens the window slowly', 'The train leaves at seven', 'You speak English very well', 'My sister cooks dinner tonight', 'The children watch cartoons together', 'I need some fresh water', 'The museum closes on Monday']
const phrase = (index: number, over: Partial<ContinuousPhrase> = {}): ContinuousPhrase => ({
  id: `p${index}`, packId: 'pack', english: SENTENCES[index % SENTENCES.length] + (index >= SENTENCES.length ? ` ${index}` : ''), portuguese: `frase ${index}`, accepted: [], audioUrl: null, audio: true,
  shaky: false, due: false, strength: 1, ...over,
})
const many = (count: number, from = 0, over?: Partial<ContinuousPhrase>) => Array.from({ length: count }, (_, index) => phrase(from + index, over))
const offer = (fresh: ContinuousPhrase[] = []): ContinuousOffer => ({
  lesson: fresh.length > 0 ? { packId: 'new', name: 'Números', fresh, total: fresh.length, started: false } : null,
  limit: { doneToday: 0, allowed: 3, load: 0, closed: null }, exam: null, names: [],
})
const dos = (round: Round) => round.steps.filter((step) => step.type === 'do')
const rounds = (count: number): DayLog => ({ ...emptyDay(today), rounds: count })

describe('a rodada', () => {
  const pool = many(12)
  const formatsOf = makeFormatsOf([...pool, ...many(8, 12)], true)

  it('tem oito exercícios, sem a mesma frase duas vezes seguidas e com jeitos variados', () => {
    for (let number = 0; number < 12; number++) {
      const round = buildRound({ pool, fresh: [], log: rounds(number), formatsOf })
      expect(dos(round)).toHaveLength(ROUND_SIZE)
      round.steps.slice(1).forEach((step, index) => expect(step.phrase.id).not.toBe(round.steps[index].phrase.id))
      expect(new Set(dos(round).map((step) => step.type === 'do' && step.format)).size).toBeGreaterThanOrEqual(3)
      for (const step of dos(round)) if (step.type === 'do') expect(formatsOf(step.phrase)).toContain(step.format)
    }
  })

  it('começa pelo que escapou e pelo que a Revisão já pede', () => {
    const mixed = [...many(6), phrase(6, { due: true }), phrase(7, { shaky: true })]
    const round = buildRound({ pool: mixed, fresh: [], log: emptyDay(today), formatsOf })
    expect(round.steps.slice(0, 2).map((step) => step.phrase.id)).toEqual(['p7', 'p6'])
  })

  it('inclui a prática de hoje mesmo quando há uma lição nova e revisões vencidas', () => {
    const recent = phrase(7, { practicedToday: true })
    const mixed = [...many(6, 0, { due: true }), recent]
    const round = buildRound({ pool: mixed, fresh: many(8, 12), log: emptyDay(today), formatsOf })
    expect(dos(round).slice(0, 2).map((step) => step.phrase.id)).toEqual(['p0', 'p7'])
    expect(dos(round)).toHaveLength(ROUND_SIZE)
  })

  it('apresenta cada frase nova antes de perguntar e usa todas logo em seguida', () => {
    const fresh = many(8, 12)
    const round = buildRound({ pool, fresh, log: emptyDay(today), formatsOf })
    expect(round.kind).toBe('licao')
    expect(dos(round)).toHaveLength(ROUND_SIZE)
    const met = round.steps.flatMap((step, index) => step.type === 'meet' ? [{ id: step.phrase.id, index }] : [])
    expect(met.map((item) => item.id)).toEqual(['p12', 'p13', 'p14', 'p15'])
    for (const item of met) {
      const uses = round.steps.flatMap((step, index) => step.type === 'do' && step.phrase.id === item.id ? [index] : [])
      expect(uses.length).toBeGreaterThanOrEqual(1)
      expect(uses[0]).toBeGreaterThan(item.index)
    }
  })

  it('não deixa uma frase nova sozinha pra rodada seguinte', () => {
    expect(buildRound({ pool, fresh: many(5, 12), log: emptyDay(today), formatsOf }).steps.filter((step) => step.type === 'meet')).toHaveLength(5)
  })

  it('a cada três rodadas vem um desafio com o que escapou, sem alternativa pronta', () => {
    let log = rounds(CHALLENGE_EVERY - 1)
    log = recordTry(log, 'p3', 'escolha', false)
    const round = buildRound({ pool, fresh: many(4, 12), log, formatsOf })
    expect(round.kind).toBe('desafio')
    expect(round.steps[0].phrase.id).toBe('p3')
    expect(dos(round).some((step) => step.type === 'do' && ['escolha', 'completar'].includes(step.format))).toBe(false)
    // Nem quando a frase já passou por todos os jeitos difíceis.
    for (const format of ['ingles', 'ouvir', 'montar', 'sentido'] as const) log = recordTry(log, 'p3', format, true)
    expect(buildRound({ pool, fresh: [], log, formatsOf }).steps[0]).toMatchObject({ type: 'do', phrase: { id: 'p3' }, format: 'ingles' })
    expect(round.steps.some((step) => step.type === 'meet')).toBe(false)
  })

  it('sem gravação ou sem microfone, não pede pra ouvir nem falar', () => {
    const silent = many(9, 0, { audio: false })
    const steps = Array.from({ length: 6 }, (_, number) => dos(buildRound({ pool: silent, fresh: [], log: rounds(number), formatsOf: makeFormatsOf(silent, true) }))).flat()
    expect(steps.some((step) => step.type === 'do' && ['ouvir', 'falar'].includes(step.format))).toBe(false)
    expect(makeFormatsOf(pool, false)(pool[0])).not.toContain('falar')
  })

  it('tem fala em toda rodada, da primeira em diante, nunca duas seguidas', () => {
    let known = pool, log = emptyDay(today)
    const fresh = many(8, 12)
    const kinds = new Set<string>()
    for (let number = 0; number < 12; number++) {
      const left = fresh.filter((item) => !log.phrases[item.id]?.met)
      const round = buildRound({ pool: known, fresh: left, log, formatsOf })
      kinds.add(round.kind)
      const formats = dos(round).map((step) => step.type === 'do' ? step.format : null)
      expect(formats.filter((format) => format === 'falar')).toHaveLength(SPEAK_PER_ROUND)
      expect(formats.indexOf('falar')).toBeLessThanOrEqual(2)
      formats.slice(1).forEach((format, index) => expect(format === 'falar' && formats[index] === 'falar').toBe(false))
      expect(formats.filter((format) => format && ['ouvir', 'sentido', 'ingles'].includes(format)).length).toBeLessThanOrEqual(round.kind === 'desafio' ? 4 : 3)
      for (const step of round.steps) {
        if (step.type === 'meet') { log = recordMeeting(log, step.phrase.id); known = [step.phrase, ...known] }
        else log = recordTry(log, step.phrase.id, step.format, true)
      }
      log = { ...log, rounds: number + 1 }
    }
    expect(kinds).toEqual(new Set(['licao', 'desafio', 'reforco']))
  })

  it('lição ainda sem gravação puxa frases conhecidas que têm, pra ter fala', () => {
    const fresh = many(8, 12, { audio: false })
    const mixed = [...many(9, 0, { audio: false }), ...many(3, 9)]
    for (const [number, left] of [[0, fresh], [1, []], [2, []]] as const) {
      const round = buildRound({ pool: mixed, fresh: [...left], log: rounds(number), formatsOf: makeFormatsOf([...mixed, ...fresh], true) })
      expect(dos(round)).toHaveLength(ROUND_SIZE)
      expect(dos(round).filter((step) => step.type === 'do' && step.format === 'falar').length).toBeGreaterThanOrEqual(2)
      for (const step of dos(round)) if (step.type === 'do' && step.format === 'falar') expect(step.phrase.audio).toBe(true)
    }
  })

  it('a rodada só de fala usa frase com gravação, sem repetir, e não gasta a vez do desafio', () => {
    const mixed = [...pool, phrase(12, { audio: false }), phrase(13, { shaky: true })]
    const of = makeFormatsOf(mixed, true)
    const round = buildSpeakingRound({ pool: mixed, log: recordTry(emptyDay(today), 'p0', 'falar', true), formatsOf: of })
    expect(round.steps[0].phrase.id).toBe('p13')
    expect(new Set(round.steps.map((step) => step.phrase.id)).size).toBe(ROUND_SIZE)
    expect(round.steps.every((step) => step.type === 'do' && step.format === 'falar' && step.phrase.audio)).toBe(true)
    expect(round.steps.some((step) => step.phrase.id === 'p0')).toBe(false)
    expect(buildSpeakingRound({ pool: many(2), log: emptyDay(today), formatsOf: of }).steps).toEqual([])
    expect(isChallengeRound({ ...rounds(2), spoken: 1 })).toBe(false)
    expect(isChallengeRound({ ...rounds(3), spoken: 1 })).toBe(true)
  })

  it('com pouquíssimas frases ainda sai uma rodada, e com nenhuma não sai nada', () => {
    const few = many(2)
    expect(dos(buildRound({ pool: few, fresh: [], log: emptyDay(today), formatsOf: makeFormatsOf(few, false) }))).toHaveLength(8)
    expect(buildRound({ pool: [], fresh: [], log: emptyDay(today), formatsOf }).steps).toHaveLength(0)
  })

  it('o que errou volta um degrau abaixo', () => {
    expect(secondChance({ type: 'do', phrase: pool[0], format: 'ingles' }, () => ['escolha', 'montar', 'ingles'])).toMatchObject({ format: 'montar', secondChance: true })
    expect(secondChance({ type: 'do', phrase: pool[0], format: 'escolha' }, () => ['escolha'])).toMatchObject({ format: 'escolha' })
  })
})

/** Joga uma rodada inteira. `right` diz se cada resposta sai certa. */
function play(session: Session, day: DayLog, formatsOf: ReturnType<typeof makeFormatsOf>, right: (id: string, index: number) => boolean) {
  let save = EMPTY_SAVE, index = 0
  while (!isOver(session)) {
    const step = session.steps[session.at]
    if (step.type === 'meet') { const move = meetPhrase(session, day, 'new'); session = move.session; day = move.day; save = mergeSaves(save, move.save); continue }
    const move = answerStep(session, day, right(step.phrase.id, index++), formatsOf)
    expect(answerStep(move.session, move.day, true, formatsOf).session).toBe(move.session)
    session = advance(move.session); day = move.day; save = mergeSaves(save, move.save)
    expect(index).toBeLessThan(40)
  }
  return { session, day: { ...day, rounds: day.rounds + 1 }, save }
}

describe('a sessão', () => {
  it('passa por uma lição inteira em poucas rodadas e domina frases certas de três jeitos', () => {
    let pool = many(9)
    const current = offer(many(12, 12))
    const formatsOf = makeFormatsOf([...pool, ...(current.lesson?.fresh ?? [])], true)
    let day = emptyDay(today), count = 0
    const mastered = new Set<string>()
    while (count < 12) {
      const session = startSession({ offer: current, pool, day, formatsOf })
      if (!session) throw new Error('sem rodada')
      const before = day
      const played = play(session, day, formatsOf, () => true)
      const result = summarize(played.session, before, played.day)
      expect(result.right).toBe(result.total)
      played.save.mastered.forEach((id) => mastered.add(id))
      day = played.day; pool = growPool(pool, played.session); count++
      if (count === 4) expect(freshLeft(current, day)).toHaveLength(0)
    }
    expect(mastered.size).toBeGreaterThan(15)
    expect(pool).toHaveLength(21)
  })

  it('quem erra tudo ainda chega ao fim, e cada erro volta no máximo três vezes por rodada', () => {
    const pool = many(9)
    const formatsOf = makeFormatsOf(pool, true)
    const session = startSession({ offer: offer(), pool, day: emptyDay(today), formatsOf }) as Session
    const played = play(session, emptyDay(today), formatsOf, () => false)
    expect(played.session.answers).toHaveLength(ROUND_SIZE + 3)
    expect(played.save.missed).toHaveLength(8)
    expect(played.save.mastered).toEqual([])
  })

  it('na rodada de fala o que não saiu volta pra ser falado de novo', () => {
    const pool = many(9), formatsOf = makeFormatsOf(pool, true)
    const session = startSession({ offer: offer(), pool, day: emptyDay(today), formatsOf, speaking: true }) as Session
    const { session: done } = play(session, emptyDay(today), formatsOf, (_, index) => index !== 0)
    expect(done.steps).toHaveLength(ROUND_SIZE + 1)
    expect(done.steps[ROUND_SIZE]).toMatchObject({ format: 'falar', secondChance: true, phrase: { id: done.steps[0].phrase.id } })
  })

  it('quem não pode falar agora segue a rodada sem fala e sem virar só digitação', () => {
    const pool = many(9), formatsOf = makeFormatsOf(pool, true)
    const session = startSession({ offer: offer(), pool, day: emptyDay(today), formatsOf, speaking: true }) as Session
    const formats = withoutSpeech({ ...session, at: 1 }, formatsOf).steps.map((step) => step.type === 'do' && step.format)
    expect(formats.slice(0, 5)).toEqual(['falar', 'ouvir', 'escolha', 'montar', 'ouvir'])
    expect(formats.slice(1)).not.toContain('falar')
  })

  it('acertar depois de errar tira a frase da lista, mas não dá folha', () => {
    let day = recordTry(emptyDay(today), 'a', 'montar', false)
    expect(day.phrases.a.pending).toBe(true)
    day = recordTry(day, 'a', 'completar', true, true)
    expect(day.phrases.a).toMatchObject({ pending: false, right: [] })
    for (const format of ['escolha', 'montar', 'ouvir'] as const) day = recordTry(day, 'a', format, true)
    expect(isMastered(day, 'a')).toBe(true)
    expect(isMastered(recordTry(day, 'a', 'ingles', false), 'a')).toBe(false)
  })

  it('frase vencida só conta como lembrada se saiu certa de primeira', () => {
    const pool = many(8, 0, { due: true })
    const formatsOf = makeFormatsOf(pool, false)
    const session = startSession({ offer: offer(), pool, day: emptyDay(today), formatsOf }) as Session
    const { save } = play(session, emptyDay(today), formatsOf, (_, index) => index !== 0)
    expect(save.missed).toHaveLength(1)
    expect(save.recalled).toHaveLength(7)
    expect(save.recalled).not.toContain(save.missed[0])
  })
})

describe('memória do aparelho', () => {
  const memory = () => {
    const data = new Map<string, string>()
    return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value), removeItem: (key: string) => void data.delete(key) }
  }
  it('guarda o dia por pessoa e recomeça no dia seguinte', () => {
    const store = memory()
    writeDay(store, 'ana', recordMeeting(emptyDay(today), 'a'))
    expect(readDay(store, 'ana', today).phrases.a.met).toBe(true)
    expect(readDay(store, 'bia', today).phrases).toEqual({})
    expect(readDay(store, 'ana', '2026-12-24')).toEqual(emptyDay('2026-12-24'))
    expect(readDay(null, 'ana', today)).toEqual(emptyDay(today))
    store.setItem('kivora:continuo:ana', '{quebrado')
    expect(readDay(store, 'ana', today)).toEqual(emptyDay(today))
  })
  it('a caixa de saída só perde o que foi confirmado', () => {
    const store = memory()
    const sent = { ...EMPTY_SAVE, met: ['a'], missed: ['b'] }
    writeOutbox(store, 'ana', mergeSaves(sent, { ...EMPTY_SAVE, met: ['c'], recalled: ['b', 'd'] }))
    const left = withoutSaved(readOutbox(store, 'ana'), sent)
    expect(left).toMatchObject({ met: ['c'], missed: [], recalled: ['d'] })
    writeOutbox(store, 'ana', EMPTY_SAVE)
    expect(readOutbox(store, 'ana')).toEqual(EMPTY_SAVE)
  })
})

describe('o que vai pra Revisão', () => {
  const row = (id: string, over: Partial<ReviewVersion> = {}): ReviewVersion => ({
    card_id: id, pack_id: 'pack', interval_days: 6, ease_factor: 2.5, repetitions: 2, total_reviews: 3, learning_step: null, lapses: 0, quality: 4,
    review_date: '2026-12-20T12:00:00.000Z', next_review_date: '2026-12-23T12:00:00.000Z', ...over,
  })
  const ids = ['a', 'b', 'c', 'd', 'e']
  const plan = (save: Partial<typeof EMPTY_SAVE>, rows: ReviewVersion[] = [], byDay: number[] = []) => planContinuousWrites({
    userId: 'u', now, save: { ...EMPTY_SAVE, ...save }, byDay, packIdByCardId: new Map(ids.map((id) => [id, 'pack'])), existing: new Map(rows.map((item) => [item.card_id, item])),
  })
  const day = (iso: string) => getAppDateString(iso)

  it('nada volta hoje', () => {
    const writes = plan({ met: ['a', 'b'], missed: ['b', 'c', 'd'], recalled: ['e'] }, [row('c'), row('e', { repetitions: 0, learning_step: 0, interval_days: 0 })])
    expect(writes).toHaveLength(5)
    for (const write of writes) expect(day(write.row.next_review_date) > today).toBe(true)
  })

  it('frase nova entra espalhada, errada volta amanhã, dominada em quatro dias', () => {
    const writes = plan({ met: ['a', 'b', 'c'], missed: ['b'], mastered: ['c'] }, [], [20, 3])
    const by = new Map(writes.map((write) => [write.row.card_id, write]))
    expect(day(by.get('a')!.row.next_review_date)).toBe('2026-12-25')
    expect(by.get('b')!.row).toMatchObject({ quality: REVIEW_GRADE.AGAIN, learning_step: 0 })
    expect(day(by.get('b')!.row.next_review_date)).toBe('2026-12-24')
    expect(by.get('c')!.row).toMatchObject({ repetitions: 1, learning_step: null, interval_days: 4 })
    expect(writes.every((write) => !write.existing && write.expected === 0)).toBe(true)
  })

  it('salvar a mesma rodada de novo não muda nada', () => {
    const save = { met: ['a'], missed: ['b', 'c'], recalled: ['d'] }
    const rows = [row('c'), row('d')]
    const after = new Map(rows.map((item) => [item.card_id, item]))
    for (const write of plan(save, rows)) after.set(write.row.card_id, { ...write.row })
    expect(plan(save, [...after.values()])).toEqual([])
  })

  it('errar duas vezes no dia não pesa em dobro, e acertar cedo demais não adianta o relógio', () => {
    const [first] = plan({ missed: ['a'] }, [row('a', { next_review_date: '2027-01-10T12:00:00.000Z', interval_days: 20 })])
    expect(first.row).toMatchObject({ lapses: 1, interval_days: 10, total_reviews: 4 })
    expect(plan({ missed: ['a'] }, [{ ...first.row }])).toEqual([])
    expect(plan({ recalled: ['a'] }, [row('a', { next_review_date: '2027-01-10T12:00:00.000Z' })])).toEqual([])
  })

  it('só gradua mais cedo quem foi conhecida hoje aqui', () => {
    const [intro] = plan({ met: ['a'] })
    expect(plan({ mastered: ['a'] }, [{ ...intro.row }])[0].row).toMatchObject({ learning_step: null, interval_days: 4, total_reviews: 2 })
    expect(plan({ mastered: ['b'] }, [row('b', { next_review_date: '2026-12-30T12:00:00.000Z' })])).toEqual([])
  })

  it('ignora frase que não é de uma lição do aluno', () => {
    expect(plan({ met: ['zzz'], missed: ['yyy'] })).toEqual([])
  })

  it('frase adiantada não aparece como revisada hoje', () => {
    const [intro] = plan({ met: ['a'] })
    expect(isAheadIntroduction(intro.row)).toBe(true)
    expect(isAheadIntroduction(row('b', { review_date: now.toISOString(), next_review_date: '2026-12-24T22:00:00.000Z' }))).toBe(false)
    expect(isAheadIntroduction(plan({ missed: ['c'] }, [row('c')])[0].row)).toBe(false)
    expect(summarizeDayProgress([{ ...intro.row, first_reviewed_at: now.toISOString() }] as never, now)).toMatchObject({ learningToday: 0, recalledToday: 0 })
  })

  it('conta quantas voltam em cada dia, com o atraso em amanhã', () => {
    expect(returnsByDay([row('a'), row('b', { next_review_date: '2026-12-24T12:00:00.000Z' }), row('c', { next_review_date: '2026-12-26T12:00:00.000Z' }), row('d', { next_review_date: '2027-12-26T12:00:00.000Z' })], now)).toEqual([2, 0, 1, 0, 0, 0, 0])
  })
})

describe('o limite de lições novas', () => {
  it('segue a Revisão que está chegando', () => {
    expect(lessonLimit(5, 0)).toMatchObject({ allowed: 3, closed: null })
    expect(lessonLimit(20, 2).closed).toBeNull()
    expect(lessonLimit(20, 3).closed).toBe('limit')
    expect(lessonLimit(30, 0)).toMatchObject({ allowed: 1, closed: null })
    expect(lessonLimit(30, 1).closed).toBe('full')
    expect(lessonLimit(41, 0).closed).toBe('full')
    expect(upcomingLoad([2, 50, 50])).toBe(34)
    expect(upcomingLoad([])).toBe(0)
  })
  it('enche o dia mais perto antes de ir adiante', () => {
    expect(spreadReturns(4, [12])).toEqual([1, 1, 2, 2])
    expect(spreadReturns(1, [90, 80, 70, 60, 50, 40])).toEqual([6])
  })

  it('em 21 dias de uso pesado a Revisão não vira bola de neve', () => {
    let seed = 7
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
    type Item = { state: Parameters<typeof toSchedulingState>[0]; due: number }
    const deck: Item[] = [], loads: number[] = []
    let lessons = 0
    const stored = (result: ReturnType<typeof scheduleReview>) => ({ interval_days: result.intervalDays, ease_factor: result.easeFactor, repetitions: result.repetitions, learning_step: result.learningStep })
    const add = (due: number, graduated = false) => deck.push({ due, state: graduated ? { interval_days: 4, ease_factor: 2.5, repetitions: 1, learning_step: null } : { interval_days: 0, ease_factor: 2.5, repetitions: 0, learning_step: 1 } })
    for (let at = 0; at < 21; at++) {
      const due = deck.filter((item) => item.due <= at)
      loads.push(due.length)
      for (const item of due) {
        if (random() > 0.85) item.state = stored(scheduleReview(REVIEW_GRADE.AGAIN, toSchedulingState(item.state)))
        let result = scheduleReview(REVIEW_GRADE.GOOD, toSchedulingState(item.state))
        while (!result.graduated) result = scheduleReview(REVIEW_GRADE.GOOD, toSchedulingState(stored(result)))
        item.state = stored(result); item.due = at + Math.max(1, result.intervalDays)
      }
      for (let index = 0; index < 8; index++) add(at + 1)
      const byDay = () => Array.from({ length: 7 }, (_, index) => deck.filter((item) => index === 0 ? item.due <= at + 1 : item.due === at + 1 + index).length)
      for (let done = 0; lessonLimit(upcomingLoad(byDay()), done).closed === null; done++) {
        lessons++
        const mastered = 5
        for (const day of spreadReturns(12 - mastered, byDay())) add(at + day)
        for (let index = 0; index < mastered; index++) add(at + 4, true)
      }
    }
    const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / list.length
    expect(lessons).toBeGreaterThanOrEqual(10)
    expect(Math.max(...loads)).toBeLessThanOrEqual(65)
    expect(mean(loads.slice(14))).toBeLessThanOrEqual(45)
  })
})

describe('quando abre e o que diz no dia seguinte', () => {
  const lesson = (over: Partial<Parameters<typeof isContinuousOpen>[0][number]> = {}) => ({ pack_id: 'x', status: 'completed', assigned_date: today, assigned_by: 'auto', packs: { name: 'Família' }, ...over })
  it('abre quando as lições de hoje acabaram', () => {
    expect(isContinuousOpen([], today)).toBe(false)
    expect(isContinuousOpen([lesson({ status: 'pending' })], today)).toBe(false)
    expect(isContinuousOpen([lesson(), lesson({ status: 'pending' })], today)).toBe(false)
    expect(isContinuousOpen([lesson()], today)).toBe(true)
    expect(isContinuousOpen([lesson(), lesson({ status: 'pending|extra=1' })], today)).toBe(true)
    expect(isContinuousOpen([lesson({ status: 'pending', assigned_date: '2026-12-20' }), lesson()], today)).toBe(true)
  })
  it('lembra o que foi adiantado e para de lembrar quando a trilha andou', () => {
    const ahead = lesson({ status: 'completed|extra=1', packs: { name: 'Números' } })
    expect(describeAhead([lesson()], today)).toBeNull()
    expect(describeAhead([ahead], today)).toBe('Hoje você já adiantou “Números”. Ela conta como feita na trilha.')
    expect(describeAhead([ahead, { ...ahead, packs: { name: 'Cores' } }], '2026-12-24')).toBe('Ontem você adiantou “Números” e “Cores”. Elas já estão feitas, e a trilha segue da próxima.')
    expect(describeAhead([ahead], '2026-12-27')).toMatch(/^Da última vez/)
    expect(describeAhead([ahead, lesson({ assigned_date: '2026-12-24' })], '2026-12-25')).toBeNull()
    expect(describeAhead([{ ...ahead, status: 'pending|extra=1' }], '2026-12-24')).toBeNull()
  })
})

describe('o convite pra prova', () => {
  const studyDay = (back: number, right = 9): StudyDay => ({
    date: shiftAppDate(today, -back), correct: right * 3, wrong: (10 - right) * 3, selfReviews: 0, selfRemembered: 0, activities: 3,
    skills: (['reading', 'listening', 'writing'] as const).map((skill) => ({ skill, correct: right, total: 10 })),
  })
  const week = (right?: number) => Array.from({ length: 6 }, (_, index) => studyDay(index, right))
  const base = { level: 'A1', passed: false, lessonsDone: 30, lessonsTotal: 48, days: week(), lastFailedAt: null, now }
  it('chama quem já passaria e quem fez o nível inteiro', () => {
    expect(resolveExamInvite(base)).toEqual({ level: 'A1', reason: 'ready' })
    expect(resolveExamInvite({ ...base, lessonsDone: 48, days: [] })).toEqual({ level: 'A1', reason: 'lessons-done' })
  })
  it('não chama antes da hora', () => {
    expect(resolveExamInvite({ ...base, lessonsDone: 10 })).toBeNull()
    expect(resolveExamInvite({ ...base, days: week(7) })).toBeNull()
    expect(resolveExamInvite({ ...base, days: week().slice(0, 3) })).toBeNull()
    expect(resolveExamInvite({ ...base, passed: true })).toBeNull()
    expect(resolveExamInvite({ ...base, lessonsDone: 48, lastFailedAt: getAppDayStartUtcIso(shiftAppDate(today, -1)) })).toBeNull()
    expect(resolveExamInvite({ ...base, lastFailedAt: getAppDayStartUtcIso(shiftAppDate(today, -5)) })).not.toBeNull()
    const noListening = week().map((day) => ({ ...day, skills: day.skills.filter((item) => item.skill !== 'listening') }))
    expect(resolveExamInvite({ ...base, days: noListening })).toBeNull()
  })
})
