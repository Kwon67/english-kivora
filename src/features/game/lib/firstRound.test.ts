import { describe, expect, it } from 'vitest'
import { buildFirstRound } from './firstRound'

const cards = Array.from({ length: 9 }, (_, index) => ({ id: `c${index}`, english_phrase: `Frase inventada ${index}`, audio_url: `https://audio.example/${index}.mp3` }))
const seen = (count: number) => new Set(cards.slice(0, count).map(card => card.id))

describe('a primeira rodada', () => {
  it('pratica as cinco frases já vistas escolhendo, ouvindo, escrevendo e falando', () => {
    const round = buildFirstRound(cards, seen(5))
    expect(round.cards.map(card => card.id)).toEqual(['c0', 'c1', 'c2', 'c3', 'c4'])
    expect(new Set(Object.values(round.modes))).toEqual(new Set(['multiple_choice', 'listening', 'typing', 'speaking']))
  })

  it('não testa ninguém numa frase que ainda não apareceu', () => {
    const round = buildFirstRound(cards, seen(2))
    expect(round.cards).toHaveLength(9)
    for (const card of cards.slice(2)) expect(round.modes[card.id]).toBe('flashcard')
    expect(Object.values(buildFirstRound(cards, new Set()).modes).every(mode => mode === 'flashcard')).toBe(true)
  })

  it('frase sem gravação não cai em ouvir nem em falar', () => {
    const silent = cards.map(card => ({ ...card, audio_url: null }))
    const modes = Object.values(buildFirstRound(silent, seen(5)).modes)
    expect(modes).not.toContain('listening')
    expect(modes).not.toContain('speaking')
    expect(new Set(modes)).toEqual(new Set(['multiple_choice', 'typing']))
  })
})
