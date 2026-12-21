import { describe, expect, it } from 'vitest'
import { KIVORA_CHARACTERS } from '@/features/profile/characters/characters'
import { greetingFor } from './homeSummary'
import { companionPhrases, practiceCast } from './homeCast'

describe('the cast on the home', () => {
  it('never shows the learner’s own companion twice', () => {
    for (const { id } of KIVORA_CHARACTERS) {
      const cast = Object.values(practiceCast(id))
      expect(cast).not.toContain(id)
      expect(new Set(cast).size).toBe(3)
    }
  })
  it('greets like the title does, at every hour', () => {
    for (let hour = 0; hour < 24; hour++) expect(companionPhrases(hour, 'review')[0].pt).toBe(`${greetingFor(hour)}!`)
  })
})
