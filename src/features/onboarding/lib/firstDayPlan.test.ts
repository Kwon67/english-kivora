import { describe, expect, it } from 'vitest'
import {
  FIRST_DAY_NEW_CARDS,
  FIRST_DAY_RECALLS,
  firstDayInputFrom,
  firstPracticeHref,
  getFirstDayPlan,
  type FirstDayInput,
} from '@/features/onboarding/lib/firstDayPlan'

const freshUser: FirstDayInput = {
  studiedBefore: false,
  hasAssignedPack: true,
  introducedToday: 0,
  unseenPhrases: 9,
  recalledToday: 0,
  learningToday: 0,
  totalReviews: 0,
  completedAssignments: 0,
}

const learned: FirstDayInput = {
  ...freshUser,
  introducedToday: FIRST_DAY_NEW_CARDS,
  unseenPhrases: 4,
  learningToday: FIRST_DAY_NEW_CARDS,
  totalReviews: FIRST_DAY_NEW_CARDS,
}

const step = (input: FirstDayInput, id: string) => getFirstDayPlan(input).steps.find((item) => item.id === id)

describe('quando o guia aparece', () => {
  it('aparece para quem nunca estudou e já tem um pack', () => {
    expect(getFirstDayPlan(freshUser).active).toBe(true)
  })

  it('não recomeça o Dia 1 para quem já estudou em outro dia', () => {
    expect(getFirstDayPlan({ ...freshUser, studiedBefore: true }).active).toBe(false)
  })

  it('não aparece sem pack — esse caso é do checklist de escolher pack', () => {
    expect(getFirstDayPlan({ ...freshUser, hasAssignedPack: false }).active).toBe(false)
  })

  it('some sozinho quando os três passos terminam', () => {
    const plan = getFirstDayPlan({ ...learned, completedAssignments: 1, recalledToday: FIRST_DAY_RECALLS })
    expect(plan.complete).toBe(true)
    expect(plan.active).toBe(false)
    expect(plan.nextStep).toBeNull()
  })

  it('some para quem já tem histórico, mesmo com a conta recém-criada', () => {
    expect(getFirstDayPlan({ ...freshUser, totalReviews: 200 }).active).toBe(false)
  })
})

describe('uma ação por vez', () => {
  it('só libera o primeiro passo no começo', () => {
    const plan = getFirstDayPlan(freshUser)
    expect(plan.nextStep?.id).toBe('learn')
    expect(plan.steps.filter((item) => !item.locked)).toHaveLength(1)
  })

  it('libera os seguintes depois de aprender', () => {
    const plan = getFirstDayPlan(learned)
    expect(plan.steps.every((item) => !item.locked)).toBe(true)
    expect(plan.nextStep?.id).toBe('practice')
  })

  it('um pack com menos de cinco frases não prende ninguém no primeiro passo', () => {
    expect(step({ ...freshUser, introducedToday: 3, unseenPhrases: 0, learningToday: 3 }, 'learn')?.done).toBe(true)
    expect(step({ ...freshUser, introducedToday: 3, unseenPhrases: 2, learningToday: 3 }, 'learn')?.done).toBe(false)
  })
})

describe('o último passo', () => {
  it('continua pendente quando o usuário só aprendeu frases novas', () => {
    expect(step(learned, 'recall')?.done).toBe(false)
  })

  it('completa quando as frases voltam e são lembradas', () => {
    expect(step({ ...learned, recalledToday: FIRST_DAY_RECALLS - 1 }, 'recall')?.done).toBe(false)
    expect(step({ ...learned, recalledToday: FIRST_DAY_RECALLS }, 'recall')?.done).toBe(true)
  })

  it('não manda para uma revisão vazia quem achou tudo fácil', () => {
    // "Fácil" gradua a frase para daqui a 4 dias: nada volta hoje.
    expect(step({ ...learned, learningToday: 0 }, 'recall')?.done).toBe(true)
    expect(getFirstDayPlan({ ...learned, learningToday: 0, completedAssignments: 1 }).active).toBe(false)
  })
})

describe('a promessa de tempo', () => {
  it('soma cinco minutos, que é o que o card anuncia', () => {
    expect(getFirstDayPlan(freshUser).totalMinutes).toBe(5)
  })
})

describe('firstDayInputFrom', () => {
  const progress = { introducedBefore: 0, introducedToday: 0, unseenInRoutine: 9, recalledToday: 0, learningToday: 0, totalReviews: 0 }
  const base = { progress, hasAssignedPack: true, today: '2026-12-22' }

  it('conta parada há dias, sem nenhum estudo, ainda recebe o guia', () => {
    const input = firstDayInputFrom({ ...base, assignments: [{ status: 'pending', assigned_date: '2026-11-24' }, { status: 'pending', assigned_date: '2026-12-22' }] })
    expect(getFirstDayPlan(input).active).toBe(true)
  })

  it('lição concluída ou frase conhecida em outro dia encerra o primeiro dia', () => {
    expect(firstDayInputFrom({ ...base, assignments: [{ status: 'completed', assigned_date: '2026-12-21' }] }).studiedBefore).toBe(true)
    expect(firstDayInputFrom({ ...base, progress: { ...progress, introducedBefore: 1 }, assignments: [] }).studiedBefore).toBe(true)
  })

  it('sem conseguir ler as revisões, não chuta que é o primeiro dia', () => {
    expect(getFirstDayPlan(firstDayInputFrom({ ...base, assignments: [], progressUnavailable: true })).active).toBe(false)
  })
})

describe('firstPracticeHref', () => {
  it('usa a lição de hoje e, sem ela, qualquer lição aberta', () => {
    expect(firstPracticeHref([{ id: 'hoje' }], [{ id: 'velha', status: 'pending' }])).toBe('/play/hoje')
    expect(firstPracticeHref([], [{ id: 'feita', status: 'completed' }, { id: 'velha', status: 'pending' }])).toBe('/play/velha')
    expect(firstPracticeHref([], [])).toBeUndefined()
  })
})
