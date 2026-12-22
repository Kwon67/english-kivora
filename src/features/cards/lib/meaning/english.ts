/** O que a frase em inglês permite: de quem ela fala, em que tempo, se é um pedido. É a referência do sentido. */

export type EnglishClues = {
  text: string
  /** Pessoas que o inglês nomeia como sujeito ou objeto. */
  persons: Set<Person>
  possessives: Set<Person>
  has: (pattern: RegExp) => boolean
}

/** 1 eu · 2 você · 2p vocês · 3m ele · 3f ela · 1p nós · 3p eles · it isso */
export type Person = '1' | '2' | '2p' | '3m' | '3f' | '1p' | '3p' | 'it'

export function normalizeEnglish(value: string) {
  return value.toLowerCase().replace(/[’‘´`]/g, "'").replace(/\s+/g, ' ').trim()
}

const PERSONS: Array<[RegExp, Person[]]> = [
  [/\b(i|me|myself)\b/, ['1']],
  [/\b(you|yourself|yourselves|ya)\b/, ['2', '2p']],
  [/\b(he|him|himself)\b/, ['3m']],
  [/\b(she|her|herself)\b/, ['3f']],
  [/\b(we|us|ourselves|let's)\b/, ['1p']],
  [/\b(they|them|themselves)\b/, ['3p']],
  [/\b(it|itself|this|that|these|those)\b/, ['it']],
]
const POSSESSIVES: Array<[RegExp, Person[]]> = [
  [/\b(my|mine)\b/, ['1']],
  [/\b(your|yours)\b/, ['2', '2p']],
  [/\bhis\b/, ['3m']],
  [/\b(her|hers)\b/, ['3f']],
  [/\b(our|ours)\b/, ['1p']],
  [/\b(their|theirs)\b/, ['3p']],
  [/\bits\b/, ['it']],
]

const collect = (text: string, table: Array<[RegExp, Person[]]>) => new Set(table.flatMap(([pattern, persons]) => (pattern.test(text) ? persons : [])))

export function readEnglish(phrase: string): EnglishClues {
  const text = normalizeEnglish(phrase)
  return {
    text,
    persons: collect(text, PERSONS),
    possessives: collect(text, POSSESSIVES),
    has: (pattern) => pattern.test(text),
  }
}
