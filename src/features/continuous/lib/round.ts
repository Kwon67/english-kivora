import { isMastered, type DayLog } from './dayLog'
import { LADDER, type ContinuousPhrase, type PracticeFormat } from './types'

/** Exercícios numa rodada: cabe em uns três minutos. */
export const ROUND_SIZE = 8
/** Frases novas apresentadas por rodada. */
export const FRESH_PER_ROUND = 4
/** A cada tantas rodadas vem um desafio. */
export const CHALLENGE_EVERY = 3
/** Quantas vezes numa rodada uma frase errada volta no fim. */
export const MAX_SECOND_CHANCES = 3

export type RoundKind = 'licao' | 'reforco' | 'desafio'
export type RoundStep =
  | { type: 'meet'; phrase: ContinuousPhrase }
  | { type: 'do'; phrase: ContinuousPhrase; format: PracticeFormat; secondChance?: boolean }
export type Round = { kind: RoundKind; steps: RoundStep[] }

/** Os formatos que uma frase aceita neste aparelho. */
export type FormatsOf = (phrase: ContinuousPhrase) => PracticeFormat[]

const TYPED: PracticeFormat[] = ['ouvir', 'sentido', 'ingles']
/** Sem ajuda nenhuma na tela, do que mais pede pro que menos pede. */
const HARD: PracticeFormat[] = ['ingles', 'falar', 'ouvir', 'montar', 'sentido', 'completar', 'escolha']

type Pick = 'gentle' | 'climb' | 'hard'

/** Dá os formatos de uma rodada: cada frase sobe a escada, e a rodada não vira oito vezes a mesma coisa. */
function formatPicker(log: DayLog, formatsOf: FormatsOf) {
  const inRound = new Map<string, PracticeFormat[]>()
  const counts = new Map<PracticeFormat, number>()
  let last: PracticeFormat | null = null

  return (phrase: ContinuousPhrase, how: Pick): PracticeFormat => {
    const accepts = formatsOf(phrase)
    const day = log.phrases[phrase.id]
    const used = [...(day?.tried ?? []), ...(inRound.get(phrase.id) ?? [])]
    const order = how === 'hard' ? HARD : LADDER
    const available = order.filter((format) => accepts.includes(format))
    let open = available.filter((format) => !used.includes(format))
    // Deu a volta em todos: recomeça, sem repetir o que acabou de sair.
    if (open.length === 0) open = available.filter((format) => format !== used[used.length - 1])
    if (open.length === 0) open = available.length > 0 ? available : ['escolha']

    if (day?.pending && how !== 'hard') {
      // O que escapou volta um degrau abaixo.
      const from = LADDER.indexOf(day.missedIn ?? 'escolha')
      const easier = LADDER.filter((format, index) => accepts.includes(format) && index < from)
      if (easier.length > 0) open = easier.slice(-2)
    } else if (how === 'climb' && phrase.strength >= 7 && open.length > 1) {
      // Frase firme não precisa de alternativa pronta.
      open = open.filter((format) => format !== 'escolha')
    }

    const wide = open.slice(0, how === 'gentle' ? 2 : 3)
    const typed = TYPED.reduce((sum, format) => sum + (counts.get(format) ?? 0), 0)
    const roomy = [wide, open].map((list) => list.filter((format) =>
      (how === 'hard' || !TYPED.includes(format) || typed < 4) && (format !== 'falar' || (counts.get('falar') ?? 0) < 2))).find((list) => list.length > 0) ?? wide
    const chosen = roomy.reduce((best, format) => {
      const weight = (item: PracticeFormat) => (counts.get(item) ?? 0) + (item === last ? 0.5 : 0)
      return weight(format) < weight(best) ? format : best
    })

    counts.set(chosen, (counts.get(chosen) ?? 0) + 1)
    inRound.set(phrase.id, [...(inRound.get(phrase.id) ?? []), chosen])
    last = chosen
    return chosen
  }
}

/** Mesma rodada, mesma ordem: o sorteio sai da data e do número da rodada, não do acaso. */
function seeded(text: string) {
  let seed = [...text].reduce((sum, char) => (Math.imul(sum, 31) + char.charCodeAt(0)) >>> 0, 7)
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

/** Uma frase só, como cabeça de fila: o que escapou hoje, o que vive escapando, o que a Revisão já pede. */
function urgent(pool: ContinuousPhrase[], log: DayLog) {
  const day = (phrase: ContinuousPhrase) => log.phrases[phrase.id]
  const pending = pool.filter((phrase) => day(phrase)?.pending)
  const shaky = pool.filter((phrase) => phrase.shaky && !day(phrase)?.tried.length)
  const due = pool.filter((phrase) => phrase.due && !phrase.shaky && !day(phrase)?.tried.length)
  return [...pending, ...shaky, ...due]
}

export function isChallengeRound(log: DayLog) {
  return log.rounds % CHALLENGE_EVERY === CHALLENGE_EVERY - 1
}

export function buildRound({ pool, fresh, log, formatsOf }: {
  /** Frases que a pessoa já conhece. */
  pool: ContinuousPhrase[]
  /** Frases da lição nova que ela ainda não viu. Vazio quando não cabe lição hoje. */
  fresh: ContinuousPhrase[]
  log: DayLog
  formatsOf: FormatsOf
}): Round {
  const random = seeded(`${log.date}:${log.rounds}`)
  const pick = formatPicker(log, formatsOf)
  const jitter = new Map(pool.map((phrase) => [phrase.id, random()]))
  const tries = (phrase: ContinuousPhrase) => log.phrases[phrase.id]?.tried.length ?? 0
  const first = urgent(pool, log)
  const isUrgent = new Set(first.map((phrase) => phrase.id))
  /** Menos vista hoje primeiro; a dominada espera. */
  const rest = pool.filter((phrase) => !isUrgent.has(phrase.id)).sort((a, b) =>
    Number(isMastered(log, a.id)) - Number(isMastered(log, b.id)) || tries(a) - tries(b) || (jitter.get(a.id) ?? 0) - (jitter.get(b.id) ?? 0))

  if (isChallengeRound(log) && pool.length >= 3) {
    const missed = pool.filter((phrase) => log.phrases[phrase.id]?.missedIn)
    const known = pool.filter((phrase) => !missed.includes(phrase)).sort((a, b) =>
      (log.phrases[b.id]?.right.length ?? 0) - (log.phrases[a.id]?.right.length ?? 0) || b.strength - a.strength || (jitter.get(a.id) ?? 0) - (jitter.get(b.id) ?? 0))
    const chosen = fill([...missed, ...known], ROUND_SIZE)
    return { kind: 'desafio', steps: chosen.map((phrase) => ({ type: 'do', phrase, format: pick(phrase, 'hard') })) }
  }

  if (fresh.length > 0) {
    // Uma frase sozinha não rende rodada: a última vai junto com as outras.
    const block = fresh.slice(0, fresh.length <= FRESH_PER_ROUND + 1 ? fresh.length : FRESH_PER_ROUND)
    const steps: RoundStep[] = first.slice(0, 2).map((phrase) => ({ type: 'do', phrase, format: pick(phrase, 'climb') }))
    const lead = steps.length
    for (let at = 0; at < block.length; at += 2) {
      const pair = block.slice(at, at + 2)
      steps.push(...pair.map((phrase): RoundStep => ({ type: 'meet', phrase })))
      steps.push(...pair.map((phrase): RoundStep => ({ type: 'do', phrase, format: pick(phrase, 'gentle') })))
    }
    const missing = ROUND_SIZE - lead - block.length
    const again = block.slice(0, missing)
    const more = fill([...first.slice(2), ...rest], missing - again.length)
    steps.push(...again.map((phrase): RoundStep => ({ type: 'do', phrase, format: pick(phrase, 'climb') })))
    steps.push(...more.map((phrase): RoundStep => ({ type: 'do', phrase, format: pick(phrase, 'climb') })))
    return { kind: 'licao', steps }
  }

  const chosen = fill([...first.slice(0, 5), ...rest, ...first.slice(5)], ROUND_SIZE)
  return { kind: 'reforco', steps: chosen.map((phrase) => ({ type: 'do', phrase, format: pick(phrase, 'climb') })) }
}

/** Com poucas frases, elas voltam na mesma rodada de outro jeito, nunca duas vezes seguidas. */
function fill(phrases: ContinuousPhrase[], size: number): ContinuousPhrase[] {
  if (phrases.length === 0 || size <= 0) return []
  const laps = phrases.length === 1 ? 2 : Math.ceil(size / phrases.length)
  return Array.from({ length: laps }, () => phrases).flat().slice(0, size)
}

/** O que errou volta no fim da rodada, um degrau abaixo. */
export function secondChance(step: Extract<RoundStep, { type: 'do' }>, formatsOf: FormatsOf): RoundStep {
  const accepts = formatsOf(step.phrase)
  const easier = LADDER.slice(0, LADDER.indexOf(step.format)).filter((format) => accepts.includes(format))
  return { type: 'do', phrase: step.phrase, format: easier[easier.length - 1] ?? step.format, secondChance: true }
}
