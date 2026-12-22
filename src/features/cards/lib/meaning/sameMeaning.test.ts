import { describe, expect, it } from 'vitest'
import { buildLevelExam, isExamAnswerCorrect, type KeyedExamQuestion } from '@/features/curriculum/lib/levelExam'
import { buildMultipleChoiceOptions } from '@/features/game/lib/multipleChoiceOptions'
import type { Card } from '@/types/database.types'

const card = (id: string, en: string, pt: string) => ({ id, english_phrase: en, en, portuguese_translation: pt, pt, accepted_translations: [] }) as unknown as Card

describe('alternativas que dizem o mesmo que a certa', () => {
  it('não entram como erradas na múltipla escolha', () => {
    const options = buildMultipleChoiceOptions(card('1', 'I do not know.', 'Eu não sei.'), [
      card('1', 'I do not know.', 'Eu não sei.'),
      card('2', "I don't know.", 'Não sei não.'),
      card('3', 'I have no idea.', 'Não sei.'),
      card('4', 'I do not want it.', 'Eu não quero.'),
      card('5', 'I know.', 'Eu sei.'),
      card('6', 'He does not know.', 'Ele não sabe.'),
    ])
    expect(options).toHaveLength(4)
    expect(options).not.toContain('Não sei.')
    expect(options).not.toContain('Não sei não.')
  })

  it('nem na prova final', () => {
    const cards = [['I have to go now.', 'Eu preciso ir agora.'], ['I need to go now.', 'Eu tenho que ir agora.'], ['He is late.', 'Ele está atrasado.'], ['She is happy.', 'Ela está feliz.'], ['We are here.', 'Nós estamos aqui.'], ['They have a dog.', 'Eles têm um cachorro.']]
      .map(([en, pt], index) => ({ id: String(index), packId: String(index), en, pt }))
    let seed = 1
    const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    for (let round = 0; round < 30; round += 1) {
      for (const question of buildLevelExam(cards, rng, 6)) {
        if (question.kind !== 'en_pt' && question.kind !== 'pt_en') continue
        const pair = question.kind === 'en_pt' ? [cards[0].pt, cards[1].pt] : [cards[0].en, cards[1].en]
        if (pair.includes(question.answer)) expect(question.options!.filter((option) => pair.includes(option))).toEqual([question.answer])
      }
    }
  })
})

it('a parte escrita da prova aceita a mesma ideia dita de outro jeito', () => {
  const question = { id: 'q1', kind: 'typing', prompt: 'Eu preciso ir agora.', answer: 'I have to go now.', cardId: '1', packId: '1' } as KeyedExamQuestion
  expect(isExamAnswerCorrect(question, 'I need to go now')).toBe(true)
  expect(isExamAnswerCorrect(question, 'I do not have to go now')).toBe(false)
  expect(isExamAnswerCorrect(question, 'He has to go now')).toBe(false)
})
