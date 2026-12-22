import { normalizeSpeechPhrase, scoreSpeechTranscript } from './speech-scoring'
import { evaluateSpeakingAnswerDetailed } from './speakingListening'

/**
 * Palavras que soam exatamente igual. O reconhecedor escolhe a grafia sozinho, e quem falou não tem como dizer
 * "bye" de um jeito que não seja também "by" e "buy". Só entra som idêntico: "bed" e "bad" ficam de fora.
 */
const SAME_SOUND = [
  'by buy bye', 'to too two 2', 'for four 4', 'one won 1', 'eight ate 8', 'there their', 'here hear', 'see sea', 'son sun', 'meet meat',
  'right write', 'know no', 'new knew', 'hi high', 'our hour', 'week weak', 'flour flower', 'wear where', 'which witch', 'wait weight',
  'whole hole', 'pair pear', 'blue blew', 'break brake', 'piece peace', 'road rode', 'sale sail', 'tail tale', 'mail male', 'plane plain',
  'rain reign', 'stairs stares', 'way weigh', 'wood would', 'threw through', 'past passed', 'night knight', 'sell cell', 'cent sent scent',
  'dear deer', 'fair fare', 'be bee', 'ok okay', 'mr mister', 'favorite favourite', 'color colour', 'gray grey', 'center centre',
  'theater theatre', 'neighbor neighbour',
].map((group) => group.split(' '))

function soundsLike(heard: string, expected: string) {
  return heard === expected || SAME_SOUND.some((group) => group.includes(heard) && group.includes(expected))
}

function joinsInto(first: string, second: string, whole: string) {
  if (first + second === whole) return true
  for (let cut = 2; cut <= whole.length - 2; cut += 1) {
    if (soundsLike(first, whole.slice(0, cut)) && soundsLike(second, whole.slice(cut))) return true
  }
  return false
}

type Step = { cost: number; row: number; column: number; words: string[] }

/**
 * Reescreve o que foi ouvido com a grafia da frase, só onde o som é o mesmo: "good bye" vira "goodbye", "ice-cream" e
 * "icecream" são a mesma coisa. Nenhuma palavra que não foi dita entra: quem falou só "bye" continua com "bye".
 */
export function spellLikePhrase(expectedPhrase: string, heardText: string): string {
  const expected = normalizeSpeechPhrase(expectedPhrase).split(' ').filter(Boolean)
  const heard = normalizeSpeechPhrase(heardText).split(' ').filter(Boolean)
  if (expected.length === 0 || heard.length === 0) return heard.join(' ')

  const table: Step[][] = Array.from({ length: expected.length + 1 }, () => [])
  for (let row = 0; row <= expected.length; row += 1) {
    for (let column = 0; column <= heard.length; column += 1) {
      if (row === 0 && column === 0) { table[0][0] = { cost: 0, row: 0, column: 0, words: [] }; continue }
      const options: Step[] = []
      const add = (rows: number, columns: number, cost: number, written: string[]) => {
        const from = table[row - rows]?.[column - columns]
        if (from) options.push({ cost: from.cost + cost, row: row - rows, column: column - columns, words: written })
      }
      if (row > 0 && column > 0) {
        const match = soundsLike(heard[column - 1], expected[row - 1])
        add(1, 1, match ? 0 : 1, [match ? expected[row - 1] : heard[column - 1]])
      }
      if (row > 0 && column > 1 && joinsInto(heard[column - 2], heard[column - 1], expected[row - 1])) add(1, 2, 0, [expected[row - 1]])
      if (row > 1 && column > 0 && expected[row - 2] + expected[row - 1] === heard[column - 1]) add(2, 1, 0, [expected[row - 2], expected[row - 1]])
      if (row > 0) add(1, 0, 1, [])
      if (column > 0) add(0, 1, 1, [heard[column - 1]])
      table[row][column] = options.reduce((best, option) => (option.cost < best.cost ? option : best))
    }
  }

  const written: string[] = []
  let row = expected.length
  let column = heard.length
  while (row > 0 || column > 0) {
    const step = table[row][column]
    written.unshift(...step.words)
    row = step.row
    column = step.column
  }
  return written.join(' ')
}

export type PhraseMark = {
  /** A palavra como está na frase, com maiúscula e pontuação. */
  text: string
  heard: boolean
  /** Quando só um pedaço da palavra chegou ("goodbye" → "bye"): onde começa e termina o que faltou. */
  gap?: [number, number]
}

function findGap(text: string, expected: string, said: string | undefined): [number, number] | undefined {
  if (!said || said.length < 2 || said.length >= expected.length) return undefined
  const start = text.toLowerCase().indexOf(expected)
  if (start < 0) return undefined
  if (expected.endsWith(said)) return [start, start + expected.length - said.length]
  if (expected.startsWith(said)) return [start + said.length, start + expected.length]
  return undefined
}

/** A frase, palavra por palavra, dizendo o que chegou. `heardText` já vem de `spellLikePhrase`. */
export function markPhrase(expectedPhrase: string, heardText: string): PhraseMark[] {
  const score = scoreSpeechTranscript(expectedPhrase, heardText)
  const aligned = score.alignment.expected
  const written = expectedPhrase.trim().split(/\s+/).filter(Boolean)
  const tokens = written.map((word) => normalizeSpeechPhrase(word).split(' ').filter(Boolean))
  const swaps = new Map(score.substitutedWords.map((swap) => [swap.expected, swap.transcript]))

  // Números por extenso ("twenty five") mudam de forma juntos; aí vale a escrita normalizada.
  if (tokens.flat().join(' ') !== aligned.map((item) => item.word).join(' ')) {
    return aligned.map((item) => ({ text: item.word, heard: item.isCorrect, gap: item.isCorrect ? undefined : findGap(item.word, item.word, swaps.get(item.word)) }))
  }

  let cursor = 0
  return written.map((text, index) => {
    const own = aligned.slice(cursor, cursor + tokens[index].length)
    cursor += tokens[index].length
    const heard = own.every((item) => item.isCorrect)
    return { text, heard, gap: !heard && own.length === 1 ? findGap(text, own[0].word, swaps.get(own[0].word)) : undefined }
  })
}

export type SpokenVerdict = 'right' | 'missing' | 'extra' | 'almost' | 'other'

export type SpokenResult = {
  accepted: boolean
  verdict: SpokenVerdict
  marks: PhraseMark[]
  /** O que chegou, com a grafia da frase. */
  heard: string
}

export function judgeSpoken(expectedPhrase: string, heardText: string): SpokenResult {
  const heard = spellLikePhrase(expectedPhrase, heardText)
  const { accepted, extraWords } = evaluateSpeakingAnswerDetailed({ expectedPhrase, transcript: heard })
  const marks = markPhrase(expectedPhrase, heard)
  // Um artigo engolido pelo reconhecedor não derruba o acerto, então também não aparece como falta.
  if (accepted) return { accepted, verdict: 'right', marks: marks.map(({ text }) => ({ text, heard: true })), heard }

  const lost = marks.filter((mark) => !mark.heard)
  const partial = lost.filter((mark) => mark.gap).length
  const swapped = scoreSpeechTranscript(expectedPhrase, heard).substitutedWords.length - partial
  const verdict: SpokenVerdict = lost.length === 0 ? 'extra'
    : lost.length === marks.length && partial === 0 ? 'other'
      : swapped > 0 || extraWords.length > 1 ? 'almost' : 'missing'
  return { accepted, verdict, marks, heard }
}
