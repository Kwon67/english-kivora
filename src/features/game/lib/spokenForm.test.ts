import { describe, expect, it } from 'vitest'
import { judgeSpoken, markPhrase, spellLikePhrase } from './spokenForm'
import { joinHeard } from './speechTranscript'

describe('spellLikePhrase', () => {
  it.each([
    ['Goodbye', 'good bye', 'goodbye'], ['Goodbye', 'good-bye', 'goodbye'], ['Goodbye', 'good buy', 'goodbye'], ['Ice cream', 'icecream', 'ice cream'],
    ['See you tonight', 'sea you to night', 'see you tonight'], ['Two tickets, please', 'to tickets please', '2 tickets please'],
  ])('%s ouvido como "%s"', (phrase, heard, written) => expect(spellLikePhrase(phrase, heard)).toBe(written))

  it.each([['Goodbye', 'bye'], ['Goodbye', 'good'], ['Good night', 'good'], ['My bad', 'my bed'], ['See you on Friday', 'see you on monday']])(
    '%s não aceita "%s"', (phrase, heard) => {
      expect(spellLikePhrase(phrase, heard)).toBe(heard)
      expect(judgeSpoken(phrase, heard).accepted).toBe(false)
    })
})

describe('markPhrase', () => {
  it('mostra qual pedaço da palavra faltou', () => {
    expect(markPhrase('Goodbye!', 'bye')).toEqual([{ text: 'Goodbye!', heard: false, gap: [0, 4] }])
    expect(markPhrase('Goodbye!', 'good')).toEqual([{ text: 'Goodbye!', heard: false, gap: [4, 7] }])
  })
  it('mantém a escrita da frase', () => {
    expect(markPhrase("I'm late, sorry.", 'i am late').map((mark) => [mark.text, mark.heard])).toEqual([["I'm", true], ['late,', true], ['sorry.', false]])
  })
})

describe('judgeSpoken', () => {
  it.each([
    ['Good morning', 'good morning', 'right'], ['Good morning', 'morning', 'missing'], ['Good morning', 'pizza', 'other'],
    ['See you on Friday', 'see you on monday', 'almost'], ['Good morning', 'good morning my dear friend', 'extra'], ['The food is hot.', 'food is hot', 'right'],
  ])('%s / %s → %s', (phrase, heard, verdict) => expect(judgeSpoken(phrase, heard).verdict).toBe(verdict))
})

describe('joinHeard', () => {
  it.each([
    ['good', 'bye', 'good bye'], ['good', 'goodbye', 'goodbye'], ['my name', 'my name is John', 'my name is John'], ['nice to', 'to meet you', 'nice to meet you'],
    ['I like to eat', 'to', 'I like to eat to'], ['thank you', 'you', 'thank you'], ['', 'bye', 'bye'],
  ])('"%s" + "%s"', (before, after, whole) => expect(joinHeard(before, after)).toBe(whole))
})
