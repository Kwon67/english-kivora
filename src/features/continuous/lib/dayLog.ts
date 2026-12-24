import type { PracticeFormat } from './types'

/** O que já foi feito hoje com cada frase. Vive no aparelho e recomeça a cada dia. */
export type PhraseDay = {
  /** Jeitos acertados de primeira. */
  right: PracticeFormat[]
  tried: PracticeFormat[]
  /** O último jeito em que ela escapou hoje. */
  missedIn?: PracticeFormat
  /** Escapou e ainda não foi acertada depois. */
  pending?: boolean
  met?: boolean
}
export type DayLog = {
  date: string
  rounds: number
  /** Quantas delas foram rodadas só de fala, que não gastam a vez do desafio. */
  spoken?: number
  phrases: Record<string, PhraseDay>
}

/** Certa de primeira em três jeitos diferentes: por hoje, está dominada. */
export const MASTERY_FORMATS = 3

export const emptyDay = (date: string): DayLog => ({ date, rounds: 0, phrases: {} })
const phraseDay = (log: DayLog, id: string): PhraseDay => log.phrases[id] ?? { right: [], tried: [] }
const withPhrase = (log: DayLog, id: string, next: PhraseDay): DayLog => ({ ...log, phrases: { ...log.phrases, [id]: next } })

export function leavesOf(log: DayLog, id: string) {
  return Math.min(MASTERY_FORMATS, phraseDay(log, id).right.length)
}

export function isMastered(log: DayLog, id: string) {
  const day = phraseDay(log, id)
  return day.right.length >= MASTERY_FORMATS && !day.pending
}

export function recordMeeting(log: DayLog, id: string): DayLog {
  return withPhrase(log, id, { ...phraseDay(log, id), met: true })
}

/** Na segunda chance o acerto tira a frase da lista de pendentes, mas não vale folha: ela foi mostrada agora há pouco. */
export function recordTry(log: DayLog, id: string, format: PracticeFormat, right: boolean, secondChance = false): DayLog {
  const day = phraseDay(log, id)
  const tried = day.tried.includes(format) ? day.tried : [...day.tried, format]
  if (!right) return withPhrase(log, id, { ...day, tried, missedIn: format, pending: true })
  const right_ = secondChance || day.right.includes(format) ? day.right : [...day.right, format]
  return withPhrase(log, id, { ...day, tried, right: right_, pending: false })
}

const KEY = 'kivora:continuo'
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function readDay(store: Store | null, userId: string, date: string): DayLog {
  try {
    const saved = JSON.parse(store?.getItem(`${KEY}:${userId}`) ?? 'null') as DayLog | null
    if (saved?.date === date && saved.phrases && typeof saved.rounds === 'number') return saved
  } catch { /* Sem memória local o dia só recomeça do zero. */ }
  return emptyDay(date)
}

export function writeDay(store: Store | null, userId: string, log: DayLog) {
  try { store?.setItem(`${KEY}:${userId}`, JSON.stringify(log)) } catch { /* idem */ }
}
