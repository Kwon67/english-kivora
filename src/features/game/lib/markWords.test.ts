import { describe, expect, it } from 'vitest'
import { markWords } from './markWords'
import { scoreSpeechTranscript } from './speech-scoring'

const missed = (phrase: string, answer: string) =>
  markWords(phrase, scoreSpeechTranscript(phrase, answer).alignment.expected).filter((word) => !word.ok).map((word) => word.text)

describe('markWords', () => {
  it('marks only the words that were left out or swapped, as they are written', () => {
    expect(missed('Can I have the bill, please?', 'can i have bill please')).toEqual(['the'])
    expect(missed('I usually wake up at seven.', 'I usually wake up at eight')).toEqual(['seven.'])
  })

  it('keeps a contraction in one piece', () => {
    expect(missed("I'm ready to go.", 'I am ready to go')).toEqual([])
    expect(missed("I'm ready to go.", 'ready to go')).toEqual(["I'm"])
  })

  it('marks nothing when the verdicts do not line up with the phrase', () => {
    expect(markWords('See you tomorrow', [{ word: 'see', isCorrect: false }])).toEqual([
      { text: 'See', ok: true }, { text: 'you', ok: true }, { text: 'tomorrow', ok: true },
    ])
  })
})
