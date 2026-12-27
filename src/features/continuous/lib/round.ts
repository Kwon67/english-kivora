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
/** Quantos exercícios da rodada são de falar, quando o aparelho ouve e há frase com gravação. */
export const SPEAK_PER_ROUND = 3
/** Onde a fala cai: logo no começo, no meio e perto do fim, nunca duas seguidas. */
const SPEAK_AT = [1, 4, 6]
/** Quantas frases com gravação toda rodada tem, mesmo quando a lição do dia ainda não tem nenhuma. */
const VOICED_PER_ROUND = 2
/** Com menos que isto, uma rodada só de fala seria a mesma frase de novo e de novo. */
export const MIN_TO_SPEAK = 3

export type RoundKind = 'licao' | 'reforco' | 'desafio' | 'fala'
export type RoundStep =
  | { type: 'meet'; phrase: ContinuousPhrase }
  | { type: 'do'; phrase: ContinuousPhrase; format: PracticeFormat; secondChance?: boolean }
export type Round = { kind: RoundKind; steps: RoundStep[] }
/** Um lugar da rodada antes de ganhar formato. */
type Slot = { type: 'meet'; phrase: ContinuousPhrase } | { type: 'do'; phrase: ContinuousPhrase; how: Pick }

/** Os formatos que uma frase aceita neste aparelho. */
export type FormatsOf = (phrase: ContinuousPhrase) => PracticeFormat[]

const TYPED: PracticeFormat[] = ['ouvir', 'sentido', 'ingles']
/** Sem ajuda nenhuma na tela, do que mais pede pro que menos pede. */
const HARD: PracticeFormat[] = ['ingles', 'ouvir', 'montar', 'sentido']

type Pick = 'gentle' | 'climb' | 'hard'

/** Os lugares que são de fala. A fala é reservada antes do resto: no sorteio da escada ela quase nunca chegava. */
function speakingSlots(slots: Slot[], log: DayLog, formatsOf: FormatsOf): Set<Slot> {
  const dos = slots.filter((slot) => slot.type === 'do')
  const chosen = new Set<number>()
  for (const target of SPEAK_AT) {
    const spoken = new Set([...chosen].map((index) => dos[index].phrase.id))
    const [best] = dos.flatMap(({ phrase }, index) => {
      if (chosen.has(index) || chosen.has(index - 1) || chosen.has(index + 1) || !formatsOf(phrase).includes('falar')) return []
      return [{ index, cost: Math.abs(index - target) + (spoken.has(phrase.id) ? 4 : 0) + (log.phrases[phrase.id]?.tried.includes('falar') ? 1.5 : 0) }]
    }).sort((a, b) => a.cost - b.cost)
    if (best) chosen.add(best.index)
  }
  return new Set([...chosen].map((index) => dos[index]))
}

function dress(slots: Slot[], log: DayLog, formatsOf: FormatsOf): RoundStep[] {
  const speaking = speakingSlots(slots, log, formatsOf)
  const pick = formatPicker(log, formatsOf, speaking.size > 0 ? 3 : 4)
  return slots.map((slot): RoundStep => slot.type === 'meet' ? slot
    : { type: 'do', phrase: slot.phrase, format: speaking.has(slot) ? 'falar' : pick(slot.phrase, slot.how) })
}

/** Dá os outros formatos da rodada: cada frase sobe a escada, e a rodada não vira oito vezes a mesma coisa. */
function formatPicker(log: DayLog, formatsOf: FormatsOf, maxTyped: number) {
  const inRound = new Map<string, PracticeFormat[]>()
  const counts = new Map<PracticeFormat, number>()
  let last: PracticeFormat | null = null

  return (phrase: ContinuousPhrase, how: Pick): PracticeFormat => {
    const accepts: PracticeFormat[] = formatsOf(phrase).filter((format) => format !== 'falar')
    const day = log.phrases[phrase.id]
    const used: PracticeFormat[] = [...(day?.tried ?? []), ...(inRound.get(phrase.id) ?? [])].filter((format) => format !== 'falar')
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
    const roomy = [wide, open].map((list) => list.filter((format) => !TYPED.includes(format) || typed < (how === 'hard' ? maxTyped + 1 : maxTyped)))
      .find((list) => list.length > 0) ?? wide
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
  const urgent = [...pending, ...shaky, ...due]
  const recent = pool.find((phrase) => phrase.practicedToday && !day(phrase)?.tried.length)
  if (recent && !urgent.includes(recent)) urgent.splice(1, 0, recent)
  return urgent
}

export function isChallengeRound(log: DayLog) {
  return (log.rounds - (log.spoken ?? 0)) % CHALLENGE_EVERY === CHALLENGE_EVERY - 1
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
    const chosen = voiced(fill([...missed, ...known], ROUND_SIZE), known, formatsOf)
    return { kind: 'desafio', steps: dress(chosen.map((phrase) => ({ type: 'do', phrase, how: 'hard' })), log, formatsOf) }
  }

  if (fresh.length > 0) {
    // Uma frase sozinha não rende rodada: a última vai junto com as outras.
    const block = fresh.slice(0, fresh.length <= FRESH_PER_ROUND + 1 ? fresh.length : FRESH_PER_ROUND)
    const slots: Slot[] = first.slice(0, 2).map((phrase) => ({ type: 'do', phrase, how: 'climb' }))
    const lead = slots.length
    for (let at = 0; at < block.length; at += 2) {
      const pair = block.slice(at, at + 2)
      slots.push(...pair.map((phrase): Slot => ({ type: 'meet', phrase })))
      slots.push(...pair.map((phrase): Slot => ({ type: 'do', phrase, how: 'gentle' })))
    }
    const missing = ROUND_SIZE - lead - block.length
    const again = block.slice(0, missing)
    const more = fill([...first.slice(2), ...rest], missing - again.length)
    slots.push(...voiced([...again, ...more], rest, formatsOf, block).map((phrase): Slot => ({ type: 'do', phrase, how: 'climb' })))
    return { kind: 'licao', steps: dress(slots, log, formatsOf) }
  }

  const chosen = voiced(fill([...first.slice(0, 5), ...rest, ...first.slice(5)], ROUND_SIZE), rest, formatsOf)
  return { kind: 'reforco', steps: dress(chosen.map((phrase) => ({ type: 'do', phrase, how: 'climb' })), log, formatsOf) }
}

/** As frases que dá pra ouvir e repetir em voz alta neste aparelho. */
export const speakable = (pool: ContinuousPhrase[], formatsOf: FormatsOf) => pool.filter((phrase) => formatsOf(phrase).includes('falar'))

/** Uma rodada só de ouvir e repetir: primeiro o que está escapando, depois o que ainda não saiu em voz alta hoje. */
export function buildSpeakingRound({ pool, log, formatsOf }: { pool: ContinuousPhrase[]; log: DayLog; formatsOf: FormatsOf }): Round {
  const random = seeded(`${log.date}:${log.rounds}:fala`)
  const phrases = speakable(pool, formatsOf)
  if (phrases.length < MIN_TO_SPEAK) return { kind: 'fala', steps: [] }
  const jitter = new Map(phrases.map((phrase) => [phrase.id, random()]))
  const first = new Set(urgent(phrases, log).map((phrase) => phrase.id))
  const spoken = (phrase: ContinuousPhrase) => Number(log.phrases[phrase.id]?.tried.includes('falar') ?? false)
  const ordered = [...phrases].sort((a, b) =>
    spoken(a) - spoken(b) || Number(first.has(b.id)) - Number(first.has(a.id)) || (jitter.get(a.id) ?? 0) - (jitter.get(b.id) ?? 0))
  return { kind: 'fala', steps: ordered.slice(0, ROUND_SIZE).map((phrase) => ({ type: 'do', phrase, format: 'falar' })) }
}

/** Garante frase com gravação na rodada: as últimas sem gravação dão lugar a conhecidas que têm. `also` já está na rodada. */
function voiced(chosen: ContinuousPhrase[], from: ContinuousPhrase[], formatsOf: FormatsOf, also: ContinuousPhrase[] = []) {
  const speaks = (phrase: ContinuousPhrase) => formatsOf(phrase).includes('falar')
  const ids = new Set([...chosen, ...also].map((phrase) => phrase.id))
  const missing = VOICED_PER_ROUND - new Set([...chosen, ...also].filter(speaks).map((phrase) => phrase.id)).size
  const spare = from.filter((phrase) => speaks(phrase) && !ids.has(phrase.id)).slice(0, Math.max(0, missing))
  const next = [...chosen]
  for (let index = next.length - 1; index >= 0 && spare.length > 0; index -= 2) if (!speaks(next[index])) next[index] = spare.shift() as ContinuousPhrase
  return next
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
