import { describe, expect, it } from 'vitest'
import { BookOpen, Coffee, Hash, Plane, SpellCheck, CalendarDays, AudioLines, Utensils, Handshake } from 'lucide-react'
import { topicIcon } from './topicIcon'

describe('topicIcon', () => {
  it('lê o assunto do nome, sem acento', () => {
    expect(topicIcon('No café')).toBe(Coffee)
    expect(topicIcon('No aeroporto')).toBe(Plane)
    expect(topicIcon('Números em contexto: zero a dez')).toBe(Hash)
    expect(topicIcon('Comidas e bebidas')).toBe(Utensils)
    expect(topicIcon('Cumprimentos e cortesia')).toBe(Handshake)
    expect(topicIcon('Dias, meses e datas')).toBe(CalendarDays)
    expect(topicIcon('Sons que confundem')).toBe(AudioLines)
  })

  it('não confunde palavras parecidas', () => {
    expect(topicIcon('Some, any, much, many', 'Gramática')).toBe(SpellCheck)
    expect(topicIcon('Verbos do dia a dia', 'Gramática')).toBe(SpellCheck)
  })

  it('cai na categoria e depois num livro', () => {
    expect(topicIcon('O verbo to be', 'Gramática')).toBe(SpellCheck)
    expect(topicIcon('Algo novo')).toBe(BookOpen)
    expect(topicIcon(null)).toBe(BookOpen)
  })
})
