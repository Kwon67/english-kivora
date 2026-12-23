import { describe, expect, it } from 'vitest'
import { resolveReviewRest, type ReviewRestInput } from './reviewRest'

const now = new Date('2026-12-22T01:54:00.000Z') // 22:54 em São Paulo, dia 21
const nothing: ReviewRestInput = { completed: 0, firstDay: false, nextLesson: null, nextDueAt: null, dueTomorrow: 0, neverStudied: false }
const lesson = { href: '/play/a1', name: 'Cumprimentos e cortesia' }
const inTenMinutes = '2026-12-22T02:04:00.000Z'

describe('"Tudo em dia" só quando for verdade', () => {
  it('aparece para quem não tem mais nada hoje', () => {
    expect(resolveReviewRest(nothing, now).kind).toBe('clear')
    expect(resolveReviewRest({ ...nothing, dueTomorrow: 5, nextDueAt: '2026-12-22T15:00:00.000Z' }, now)).toMatchObject({ kind: 'clear', text: expect.stringContaining('Amanhã voltam 5 frases') })
  })

  it.each([
    ['com a lição de hoje em aberto', { nextLesson: lesson }, 'lesson-next'],
    ['com frase voltando daqui a pouco', { nextDueAt: inTenMinutes }, 'waiting'],
    ['para quem nunca estudou', { neverStudied: true }, 'start'],
    ['no meio do primeiro dia', { firstDay: true, nextLesson: lesson, nextDueAt: inTenMinutes }, 'practice-next'],
  ] as const)('não aparece %s', (_, input, kind) => {
    const rest = resolveReviewRest({ ...nothing, ...input }, now)
    expect(rest.kind).toBe(kind)
    expect(`${rest.eyebrow} ${rest.title} ${rest.accent} ${rest.text}`.toLowerCase()).not.toContain('em dia')
  })
})

it('depois das primeiras frases, o próximo toque já é a rodada', () => {
  expect(resolveReviewRest({ ...nothing, completed: 5, firstDay: true, nextLesson: lesson }, now)).toMatchObject({ kind: 'step-done', primary: { href: '/play/a1' } })
  expect(resolveReviewRest({ ...nothing, completed: 5, firstDay: true }, now)).toMatchObject({ kind: 'session-done', primary: { href: '/home' } })
})

it('com as lições de hoje feitas, o fim da Revisão leva pra coisa nova', () => {
  const onward = { ...nothing, canContinue: true }
  for (const input of [onward, { ...onward, completed: 8 }, { ...onward, nextDueAt: inTenMinutes }]) expect(resolveReviewRest(input, now)).toMatchObject({ primary: { href: '/continuar' }, secondary: { href: '/home' } })
  expect(resolveReviewRest({ ...onward, completed: 8, nextLesson: lesson }, now).primary.href).toBe('/play/a1')
})

it('mostra a hora no fuso do app', () => {
  expect(resolveReviewRest({ ...nothing, nextDueAt: inTenMinutes }, now).accent).toBe('23:04.')
})
