import { describe, expect, it } from 'vitest'
import { buildDayPath } from './dayPath'
import { resolvePrimaryHomeAction, type HomeAssignment } from './primaryAction'

const lesson = { id: 'l2', pack_id: 'p2', status: 'pending', packs: { name: 'Números', description: null, level: 'A1' } } as HomeAssignment
const base = { streakStatus: 'normal' as const, hasPendingReviews: false, reviewDue: 0, nextAssignment: undefined, showBlitzCta: true, blitzBestScore: 0, incompleteBlitzQuestCount: 0 }
const href = (over: Partial<Parameters<typeof resolvePrimaryHomeAction>[0]>) => resolvePrimaryHomeAction({ ...base, ...over }).action.href

describe('depois da lição, o próximo passo é coisa nova', () => {
  it('a segunda lição do dia vem antes de voltar a revisar, mas a Revisão ainda abre o dia', () => {
    expect(href({ hasPendingReviews: true, reviewDue: 5, nextAssignment: lesson })).toBe('/review')
    expect(href({ hasPendingReviews: true, reviewDue: 5, nextAssignment: lesson, lessonDoneToday: true })).toBe('/play/l2')
  })
  it('com as lições feitas, continua praticando mesmo com frase pra revisar', () => {
    expect(href({ continuous: true, hasPendingReviews: true, reviewDue: 5, lessonDoneToday: true })).toBe('/continuar')
    expect(href({ continuous: true, streakStatus: 'risk' })).toBe('/continuar')
  })
  it('chama pra prova na hora certa', () => {
    expect(href({ continuous: true, exam: { level: 'A1', reason: 'lessons-done' } })).toBe('/exam/A1')
    expect(href({ nextAssignment: lesson, exam: { level: 'A1', reason: 'ready' } })).toBe('/play/l2')
  })
  it('só promete frase nova quando ela cabe hoje', () => {
    const say = (roomForNew: boolean) => resolvePrimaryHomeAction({ ...base, continuous: true, roomForNew }).action.description
    expect(say(true)).toContain('novas')
    expect(say(false)).not.toContain('novas')
  })
  it('o título sempre termina na palavra marcada, e o caminho do dia mostra a mesma coisa que o botão', () => {
    for (const over of [{ continuous: true }, { continuous: true, streakStatus: 'risk' as const }, { continuous: true, exam: { level: 'B2', reason: 'ready' as const } }]) {
      const { action } = resolvePrimaryHomeAction({ ...base, ...over })
      expect(action.title.endsWith(action.mark as string)).toBe(true)
    }
    expect(buildDayPath({ reviewed: 0, due: 4, lessons: [], actionHref: '/continuar' }).stops.map((stop) => stop.name)).toEqual(['Uma rodada a mais', '4 frases pra revisar', 'Fim do dia'])
    expect(buildDayPath({ reviewed: 3, due: 0, lessons: [], actionHref: '/continuar' }).done).toBe(true)
  })
})
