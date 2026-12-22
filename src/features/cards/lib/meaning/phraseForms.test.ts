import { describe, expect, it } from 'vitest'
import { phraseKey, type MeaningData } from './meaningData'
import { closestForms, readForms } from './phraseForms'

const words = (text: string) => text.toLowerCase().replace(/[.,!?]/g, '').split(' ')

describe('outras formas de uma frase', () => {
  it('lê frases inteiras e trocas de trecho', () => {
    const { whole, swaps } = readForms('Me chamo Ana|meu nome>o meu nome~meu primeiro nome')
    expect(whole).toEqual(['Me chamo Ana'])
    expect(swaps.map((swap) => swap.options)).toEqual([['o meu nome', 'meu primeiro nome']])
    expect(readForms()).toEqual({ whole: [], swaps: [] })
  })

  it('junta as trocas que chegam mais perto do que a pessoa escreveu', () => {
    const [closest] = closestForms('A caneta está em cima da escrivaninha', ['O lápis está na mesa.'], 'o lápis>a caneta~o lapiseiro|na mesa>em cima da escrivaninha~na carteira', words)
    expect(closest).toBe('a caneta está em cima da escrivaninha.')
  })

  it('não troca pedaço de palavra', () => {
    expect(closestForms('pé de mesa', ['pé de mesada'], 'mesa>carteira', words)).toEqual(['pé de mesada'])
  })

  it('a chave da frase ignora maiúscula, pontuação e tipo de aspas', () => {
    const phrases: MeaningData['phrases'] = { [phraseKey("I don't know.")]: ['Sei não'] }
    expect(phrases[phraseKey('i don’t know')]).toEqual(['Sei não'])
  })
})
