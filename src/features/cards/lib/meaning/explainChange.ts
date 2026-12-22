import { rawWords, stripAccents } from './portugueseParse'
import type { MeaningChange } from './portugueseMeaning'

const quoted = (word: string) => `“${word}”`

const PEOPLE: Record<string, string> = { 1: 'eu', 2: 'você', '2p': 'vocês', '3m': 'ele', '3f': 'ela', '1p': 'nós', '3p': 'eles', it: 'isso' }
const OWNER_FORMS: Record<string, RegExp> = { meu: /^(meus?|minhas?)$/i, seu: /^(seus?|suas?|teus?|tuas?)$/i, nosso: /^noss[oa]s?$/i, dele: /^dele$/i, dela: /^dela$/i, deles: /^del[ea]s$/i }

const wordsOf = (sentence: string) => sentence.split(/\s+/).map((piece) => piece.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')).filter(Boolean)
/** A maiúscula do começo é da frase, não da palavra. */
const inside = (words: string[], start: number, size: number) => { const text = words.slice(start, start + size).join(' '); return start === 0 ? text[0].toLowerCase() + text.slice(1) : text }

/** O corretor compara sem acento e com as expressões reduzidas; na tela a palavra aparece como a pessoa a lê. */
function asWritten(word: string | undefined, sentence: string): string | null {
  if (!word) return null
  if (word.startsWith('@') && PEOPLE[word.slice(1)]) return PEOPLE[word.slice(1)]
  const wanted = stripAccents(word.replace(/^[§@]/, '')).toLowerCase()
  const written = wordsOf(sentence)
  const plain = written.map((piece) => rawWords(piece).filter((part) => part !== ',').join(' '))
  const size = wanted.split(' ').length
  const start = written.findIndex((_, at) => stripAccents(written.slice(at, at + size).join(' ')).toLowerCase() === wanted || plain.slice(at, at + size).join(' ') === wanted || plain.slice(at, at + size - 1).join(' ') === wanted)
  if (start < 0) return null
  return inside(written, start, stripAccents(written.slice(start, start + size).join(' ')).toLowerCase() === wanted || plain.slice(start, start + size).join(' ') === wanted ? size : size - 1)
}

const HELPERS = /^(vou|vai|vamos|vão|vao|ia|íamos|iam|estou|tô|to|está|esta|tá|ta|estamos|estão|estao|tão|tao|estava|estavam|estávamos|tenho|tem|temos|têm|tinha|tinham)$/i
/** "vai se atrasar", e não só "atrasar": é o auxiliar que diz o tempo. */
function verbAsWritten(verb: string | null, sentence: string): string | null {
  if (!verb) return null
  const written = wordsOf(sentence)
  const at = written.findIndex((word) => word.toLowerCase() === verb.toLowerCase())
  const from = [1, 2].map((back) => at - back).find((index) => index >= 0 && HELPERS.test(written[index]))
  return at < 0 || from === undefined ? verb : inside(written, from, at - from + 1)
}

const NEGATIVE = /(?:^|[^\p{L}])(?:n[ãa]o|nunca|jamais|nada|ningu[ée]m|nenhuma?|nem|sem)(?![\p{L}])/iu

const ownerIn = (owner: string, sentence: string) => wordsOf(sentence).find((word) => OWNER_FORMS[owner]?.test(word))?.toLowerCase() ?? owner

/** Uma frase curta que diz o que mudou o sentido, ou `null` quando não dá para dizer com certeza. */
export function explainChange(change: MeaningChange, taught: string, given: string): string | null {
  const here = 'expected' in change ? asWritten(change.expected, taught) : null
  const there = 'given' in change ? asWritten(change.given, given) : null
  switch (change.kind) {
    case 'negation':
      return change.missing ? 'Faltou a negação, e isso inverte a frase.' : 'Entrou uma negação, e isso inverte a frase.'
    case 'person': {
      const { expected, given: said } = change
      if (!expected || !said || expected === 'isso' || said === 'isso') return 'Mudou de quem a frase fala.'
      return expected === said ? 'O tempo do verbo mudou.' : `Aqui é ${quoted(expected)}, não ${quoted(said)}.`
    }
    case 'owner':
      return change.expected && change.given && change.expected !== change.given ? `Aqui é ${quoted(ownerIn(change.expected, taught))}, não ${quoted(ownerIn(change.given, given))}.` : 'Mudou de quem é.'
    case 'tense': {
      const [right, wrong] = [verbAsWritten(here, taught), verbAsWritten(there, given)]
      return right && wrong && right.toLowerCase() !== wrong.toLowerCase() ? `O tempo do verbo mudou: aqui é ${quoted(right)}, não ${quoted(wrong)}.` : 'O tempo do verbo mudou.'
    }
    case 'number':
      return here && there ? `Mudou a quantidade: aqui é ${quoted(here)}, não ${quoted(there)}.` : 'Mudou a quantidade.'
    case 'word':
      return here && there && here.toLowerCase() !== there.toLowerCase() ? `Aqui é ${quoted(here)}, não ${quoted(there)}.` : null
    case 'missing':
      return here ? `Faltou ${quoted(here)}.` : null
    case 'extra':
      return there ? `${quoted(there)} não está na frase.` : null
    case 'order':
      return 'A ordem mudou o sentido.'
  }
}

/** Só fala quando uma diferença explica o erro; com muitas, a frase inteira ensina mais do que a lista. */
export function explainMeaning(changes: MeaningChange[], taught: string, given: string): string | null {
  if (!changes.length) return null
  const denies = (sentence: string) => NEGATIVE.test(sentence.replace(/\bde nada\b/gi, ''))
  if (denies(taught) !== denies(given)) return explainChange({ kind: 'negation', missing: denies(taught) }, taught, given)
  if (changes.length > 2) return null
  const [one, two] = changes
  if (two && one.kind === 'person' && two.kind === 'person' && one.expected === two.given && one.given === two.expected) return 'As pessoas trocaram de lugar na frase.'
  const swap = two && (one.kind === 'missing' && two.kind === 'extra' ? [one, two] as const : one.kind === 'extra' && two.kind === 'missing' ? [two, one] as const : null)
  if (swap) return explainChange({ kind: 'word', expected: swap[0].expected, given: swap[1].given }, taught, given)
  const reasons = changes.map((change) => explainChange(change, taught, given))
  if (reasons.some((reason) => reason === null)) return null
  const [first, second] = reasons as string[]
  return [...new Set([first, second].filter(Boolean))].join(' ')
}
