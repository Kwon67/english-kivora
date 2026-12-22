import { matchEnglishAnswer } from '@/features/game/lib/englishAnswerMatching'
import { normalizeSpeechPhrase } from '@/features/game/lib/speech-scoring'
import { sameEnglishMeaning } from './englishMeaning'
import { loadMeaningData, meaningData, phraseKey, type MeaningData } from './meaningData'
import { closestForms } from './phraseForms'
import { comparePortuguese, type MeaningChange } from './portugueseMeaning'
import { stripAccents } from './portugueseParse'
import { warmVerbs } from './portugueseVerbs'

export type AnswerGrade = {
  /** `exact` conta como acerto em tudo (sequência, revisão, prova); `partial` é só erro de digitação. */
  kind: 'exact' | 'partial' | 'wrong'
  /** Certa, mas dita de outro jeito: a tela mostra a forma da lição ao lado. */
  otherWay: boolean
  /** Na resposta errada em português, o que mudou o sentido. */
  changes: MeaningChange[]
}

const RIGHT: AnswerGrade = { kind: 'exact', otherWay: false, changes: [] }
const OTHER_WAY: AnswerGrade = { kind: 'exact', otherWay: true, changes: [] }

const plain = (value: string) => stripAccents(value).toLowerCase().replace(/['’"]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

/** "Com licença / Desculpe" e "Oi (informal)": cada forma vale sozinha. */
function writtenForms(value: string): string[] {
  const forms = new Set<string>()
  for (const source of [value, value.replace(/\([^)]*\)/g, ' ')]) {
    for (const part of [source, ...source.split(/\s*[/|]\s*/)]) if (plain(part)) forms.add(part.trim())
  }
  return [...forms]
}

const POLARITY = /^(?:nao|nunca|nada|ninguem|jamais|nem|nenhum|nenhuma|sem)$/

/** O que nenhuma outra forma da frase explica: trocar a pessoa, o tempo, o dono, a quantidade ou pôr e tirar uma negação. */
function contradiction(change: MeaningChange): string | null {
  switch (change.kind) {
    case 'negation': return `negation ${change.missing}`
    case 'person': case 'owner': return change.expected && change.given ? `${change.kind} ${change.given}` : null
    case 'tense': return `tense ${change.expected} ${change.given}`
    case 'number': return `number ${change.given}`
    case 'word': return POLARITY.test(change.expected) || POLARITY.test(change.given) ? `word ${change.given}` : null
    case 'extra': return POLARITY.test(change.given) ? `extra ${change.given}` : null
    default: return null
  }
}

const MINE = /\b(?:me|mim|comigo|meus?|minhas?)\b/g
const YOURS = /\b(?:te|ti|contigo|teus?|tuas?|seus?|suas?|voces?|lhes?)\b/g

/** "Me retorno" no lugar de "te retorno": a outra forma não fala de ninguém, e a troca passaria por ela. */
function swapsPerson(given: string, form: string, taught: string): boolean {
  const count = (text: string, who: RegExp) => text.match(who)?.length ?? 0
  const swapped = (one: RegExp, two: RegExp) => count(given, one) > Math.max(count(form, one), count(taught, one)) && count(given, two) < count(taught, two)
  return swapped(MINE, YOURS) || swapped(YOURS, MINE)
}

/** Tradução escrita em português. `accepted[0]` é a forma da lição; `english` é a frase que está sendo traduzida. */
export function gradePortugueseAnswer(input: string, accepted: string[], english: string, data: MeaningData | null = meaningData()): AnswerGrade {
  const given = plain(input)
  const forms = accepted.flatMap(writtenForms)
  if (!given || !forms.length) return { kind: 'wrong', otherWay: false, changes: [] }
  if (forms.some((form) => plain(form) === given)) return RIGHT

  const ready = closestForms(input, forms, data?.phrases[phraseKey(english)]?.[0], (text) => plain(text).split(' '))
  if (ready.some((form) => plain(form) === given)) return OTHER_WAY
  const others = ready.filter((form) => !form.startsWith('='))

  const words = data?.words?.pt ?? null
  const verdicts = forms.map((form) => comparePortuguese(input, form, english, words))
  if (verdicts.some((verdict) => verdict.kind === 'same')) return OTHER_WAY
  // O que mudou é dito em cima da frase que aparece na tela, e ela é a da lição.
  const { changes } = verdicts[0]

  let typo = verdicts.some((verdict) => verdict.kind === 'typo')
  for (const form of others) {
    const verdict = comparePortuguese(input, form, english, words)
    if (verdict.kind === 'different' || swapsPerson(given, plain(form), plain(forms[0]))) continue
    // A outra forma pode dizer menos que a da lição ("Prazer!"): ela não abre espaço para trocar a pessoa ou negar.
    const allowed = new Set(comparePortuguese(form, forms[0], english, words).changes.map(contradiction))
    if (changes.some((change) => { const found = contradiction(change); return found !== null && !allowed.has(found) })) continue
    if (verdict.kind === 'same') return OTHER_WAY
    typo = true
  }
  return typo ? { kind: 'partial', otherWay: false, changes: [] } : { kind: 'wrong', otherWay: false, changes }
}

/** Frase escrita em inglês a partir do português. */
export function gradeEnglishAnswer(input: string, taught: string, portuguese: string, data: MeaningData | null = meaningData()): AnswerGrade {
  const words = data?.words?.en ?? null
  const direct = matchEnglishAnswer(input, taught, words)
  if (direct === 'exact') return RIGHT
  if (sameEnglishMeaning(input, taught, portuguese)) return OTHER_WAY

  let partial = direct === 'partial'
  for (const form of closestForms(input, [taught], data?.phrases[phraseKey(taught)]?.[1], (text) => normalizeSpeechPhrase(text).split(' '))) {
    const match = matchEnglishAnswer(input, form, words)
    if (match === 'exact' || sameEnglishMeaning(input, form, portuguese)) return OTHER_WAY
    if (match === 'partial') partial = true
  }
  return { kind: partial ? 'partial' : 'wrong', otherWay: false, changes: [] }
}

/**
 * Deixa tudo montado enquanto a pessoa ainda está lendo e digitando, para a resposta sair na hora em que ela confirma.
 * Vai em pedaços curtos, depois da entrada da tela, para não travar a animação.
 */
export function prepareGrading(english: string): () => void {
  void loadMeaningData([english])
  const steps = [
    warmVerbs,
    () => { gradePortugueseAnswer('eu gosto', ['Eu não gosto disso.'], 'I do not like it.') },
    () => { gradePortugueseAnswer('prazer em te conhecer', ['Prazer em conhecer você.'], 'Nice to meet you.') },
    () => { gradeEnglishAnswer('i like it', 'I do not like it.', 'Eu não gosto disso.') },
  ]
  let timer = setTimeout(function next() {
    steps.shift()?.()
    if (steps.length) timer = setTimeout(next, 60)
  }, 900)
  return () => clearTimeout(timer)
}
