import { buildClozeChallenge } from '@/features/review/lib/clozeChallenge'
import { isMastered, recordMeeting, recordTry, type DayLog } from './dayLog'
import { EMPTY_SAVE, mergeSaves } from './outbox'
import { buildRound, buildSpeakingRound, isChallengeRound, MAX_SECOND_CHANCES, secondChance, type FormatsOf, type RoundKind, type RoundStep } from './round'
import type { ContinuousOffer, ContinuousPhrase, ContinuousSave, PracticeFormat } from './types'

export type Answer = { id: string; format: PracticeFormat; right: boolean; secondChance: boolean }
export type Session = {
  kind: RoundKind
  /** O nome da lição, quando a rodada é de lição nova. */
  lesson: string | null
  number: number
  steps: RoundStep[]
  at: number
  answers: Answer[]
  met: ContinuousPhrase[]
  /** A frase da tela já foi respondida: o resultado fica até a pessoa seguir. */
  answered: boolean
}

const wordsOf = (english: string) => english.trim().split(/\s+/).filter(Boolean).length

/** O que cada frase aceita. Ouvir e falar pedem gravação, falar pede microfone, montar e completar pedem frase com corpo. */
export function makeFormatsOf(phrases: ContinuousPhrase[], canSpeak: boolean): FormatsOf {
  const texts = phrases.map((phrase) => phrase.english)
  const cache = new Map<string, PracticeFormat[]>()
  return (phrase) => {
    const known = cache.get(phrase.id)
    if (known) return known
    const words = wordsOf(phrase.english)
    const formats: PracticeFormat[] = ['escolha', 'sentido', 'ingles']
    if (words >= 3 && words <= 10) formats.push('montar')
    if (buildClozeChallenge(phrase.english, texts.filter((text) => text !== phrase.english))) formats.push('completar')
    if (phrase.audio) formats.push('ouvir')
    if (phrase.audio && canSpeak) formats.push('falar')
    cache.set(phrase.id, formats)
    return formats
  }
}

/** Frases da lição que ainda não foram apresentadas, contando o que o servidor ainda não sabe. */
export function freshLeft(offer: ContinuousOffer, day: DayLog) {
  return (offer.lesson?.fresh ?? []).filter((phrase) => !day.phrases[phrase.id]?.met)
}

export function nextKind(offer: ContinuousOffer, day: DayLog, poolSize: number): RoundKind {
  if (isChallengeRound(day) && poolSize >= 3) return 'desafio'
  return freshLeft(offer, day).length > 0 ? 'licao' : 'reforco'
}

export function startSession(input: { offer: ContinuousOffer; pool: ContinuousPhrase[]; day: DayLog; formatsOf: FormatsOf; speaking?: boolean }): Session | null {
  const round = input.speaking ? buildSpeakingRound({ pool: input.pool, log: input.day, formatsOf: input.formatsOf }) : buildRound({ pool: input.pool, fresh: freshLeft(input.offer, input.day), log: input.day, formatsOf: input.formatsOf })
  if (round.steps.length === 0) return null
  return { kind: round.kind, lesson: round.kind === 'licao' ? input.offer.lesson?.name ?? null : null, number: input.day.rounds + 1, steps: round.steps, at: 0, answers: [], met: [], answered: false }
}

export type Move = { session: Session; day: DayLog; save: ContinuousSave }

export function meetPhrase(session: Session, day: DayLog, packId: string | undefined): Move {
  const step = session.steps[session.at]
  if (step?.type !== 'meet') return { session, day, save: EMPTY_SAVE }
  return {
    session: { ...session, at: session.at + 1, met: [...session.met, step.phrase] },
    day: recordMeeting(day, step.phrase.id),
    save: { ...EMPTY_SAVE, met: [step.phrase.id], lessonPackId: packId },
  }
}

/** Conta a resposta na hora. Só a primeira resposta de cada exercício vale. */
export function answerStep(session: Session, day: DayLog, right: boolean, formatsOf: FormatsOf): Move {
  const step = session.steps[session.at]
  if (step?.type !== 'do' || session.answered) return { session, day, save: EMPTY_SAVE }
  const { phrase, format } = step
  const again = Boolean(step.secondChance)
  const nextDay = recordTry(day, phrase.id, format, right, again)
  const comesBack = !right && !again && session.steps.filter((item) => item.type === 'do' && item.secondChance).length < MAX_SECOND_CHANCES
  const missedBefore = session.answers.some((answer) => answer.id === phrase.id && !answer.right)
  return {
    session: {
      ...session, answered: true,
      // Na rodada de fala a frase volta pra ser falada de novo; nas outras, um degrau abaixo.
      steps: comesBack ? [...session.steps, session.kind === 'fala' ? { ...step, secondChance: true } : secondChance(step, formatsOf)] : session.steps,
      answers: [...session.answers, { id: phrase.id, format, right, secondChance: again }],
    },
    day: nextDay,
    save: {
      ...EMPTY_SAVE,
      missed: right ? [] : [phrase.id],
      mastered: right && isMastered(nextDay, phrase.id) && !isMastered(day, phrase.id) ? [phrase.id] : [],
      recalled: right && !again && !missedBefore && phrase.due ? [phrase.id] : [],
    },
  }
}

const INSTEAD_OF_SPEAKING: PracticeFormat[] = ['ouvir', 'escolha', 'montar']

/** Quem não pode falar agora ouve e escreve a frase da tela, sem contar resposta. As próximas falas viram outros exercícios, pra não virar só digitação. */
export function withoutSpeech(session: Session, formatsOf: FormatsOf): Session {
  let turn = 0
  return {
    ...session,
    steps: session.steps.map((step, index) => {
      if (index < session.at || step.type !== 'do' || step.format !== 'falar') return step
      const wanted = INSTEAD_OF_SPEAKING[turn++ % INSTEAD_OF_SPEAKING.length]
      return { ...step, format: formatsOf(step.phrase).includes(wanted) ? wanted : 'escolha' }
    }),
  }
}

export const advance = (session: Session): Session => ({ ...session, at: session.at + 1, answered: false })
export const isOver = (session: Session) => session.at >= session.steps.length

export function summarize(session: Session, before: DayLog, after: DayLog) {
  const first = session.answers.filter((answer) => !answer.secondChance)
  const ids = [...new Set([...session.met.map((phrase) => phrase.id), ...session.answers.map((answer) => answer.id)])]
  const phrases = ids.map((id) => session.steps.find((step) => step.phrase.id === id)?.phrase).filter((phrase): phrase is ContinuousPhrase => Boolean(phrase))
  return {
    right: first.filter((answer) => answer.right).length,
    total: first.length,
    phrases,
    mastered: ids.filter((id) => isMastered(after, id) && !isMastered(before, id)),
    met: session.met.length,
  }
}

/** Depois de salvar, tira da caixa de saída só o que foi confirmado. */
export function withoutSaved(current: ContinuousSave, saved: ContinuousSave): ContinuousSave {
  const rest = (list: string[], done: string[]) => list.filter((id) => !done.includes(id))
  return mergeSaves(EMPTY_SAVE, {
    met: rest(current.met, saved.met), missed: rest(current.missed, saved.missed), mastered: rest(current.mastered, saved.mastered),
    recalled: rest(current.recalled, saved.recalled), lessonPackId: current.lessonPackId,
  })
}

/** As frases conhecidas crescem com as que acabaram de ser apresentadas, e a que foi lembrada sai da fila da Revisão. */
export function growPool(pool: ContinuousPhrase[], session: Session): ContinuousPhrase[] {
  const right = new Set(session.answers.filter((answer) => answer.right).map((answer) => answer.id))
  const missed = new Set(session.answers.filter((answer) => !answer.right).map((answer) => answer.id))
  const known = new Set(pool.map((phrase) => phrase.id))
  return [...session.met.filter((phrase) => !known.has(phrase.id)), ...pool].map((phrase) =>
    missed.has(phrase.id) ? { ...phrase, due: false } : right.has(phrase.id) ? { ...phrase, due: false, shaky: false } : phrase)
}
