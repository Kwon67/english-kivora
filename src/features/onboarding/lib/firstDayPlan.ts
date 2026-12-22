import { isAssignmentCompleted } from '@/features/game/lib/assignmentStatus'

/**
 * O primeiro dia guiado.
 *
 * Problema que isto resolve: o onboarding termina atribuindo um pack, o que faz
 * `hasAssignedPack` virar true e joga o iniciante direto no dashboard completo — herói, heatmap,
 * carrossel, quests, rotina, packs. Dez coisas competindo, nenhuma dizendo "faça isto agora".
 * O único elemento guiado que existia (OnboardingChecklist) ainda mandava "escolha um pack",
 * que é justamente o que a pessoa acabou de fazer.
 *
 * A regra aqui é uma ação por vez, e cada passo só conta como feito quando o dado prova que ele
 * aconteceu de verdade — nada de marcar check por visitar uma página.
 */

/** Quantos cards novos contam como "conheci minhas primeiras frases". */
export const FIRST_DAY_NEW_CARDS = 5

/** Quantas frases precisam voltar e ser lembradas para o último passo contar como feito. */
export const FIRST_DAY_RECALLS = 3

export type FirstDayStepId = 'learn' | 'practice' | 'recall'

export type FirstDayInput = {
  /**
   * Já estudou em algum dia anterior (frase conhecida ou lição concluída). É isto, e não a idade da
   * conta, que diz se hoje é o primeiro dia: quem criou a conta e só voltou semanas depois ainda
   * precisa do guia, e quem terminou ontem à noite não pode recomeçar o "Dia 1" de manhã.
   */
  studiedBefore: boolean
  hasAssignedPack: boolean
  /** Cards vistos pela PRIMEIRA vez hoje. */
  introducedToday: number
  /** Frases do pack que ele ainda não viu. Um pack curto acaba antes de cinco. */
  unseenPhrases: number
  /** Frases que voltaram hoje e foram lembradas. */
  recalledToday: number
  /** Frases respondidas hoje que ainda voltam hoje. */
  learningToday: number
  /** Revisões da vida inteira. Serve para saber se o usuário já passou do dia um. */
  totalReviews: number
  completedAssignments: number
  /** Para onde "Jogue uma rodada" leva: a lição pendente, se houver. */
  practiceHref?: string
}

export type FirstDayStep = {
  id: FirstDayStepId
  title: string
  description: string
  minutes: number
  href: string
  cta: string
  done: boolean
  /** Verdadeiro enquanto um passo anterior não foi concluído. */
  locked: boolean
}

export type FirstDayPlan = {
  /** Se falso, a Home mostra o dashboard normal. */
  active: boolean
  steps: FirstDayStep[]
  /** O único passo que o usuário deve fazer agora. Null quando tudo terminou. */
  nextStep: FirstDayStep | null
  doneCount: number
  totalMinutes: number
  complete: boolean
}

function buildSteps(input: FirstDayInput): FirstDayStep[] {
  const learnDone = input.introducedToday >= FIRST_DAY_NEW_CARDS || (input.introducedToday > 0 && input.unseenPhrases === 0)
  const practiceDone = input.completedAssignments > 0
  // Quem marcou tudo como fácil não tem frase voltando hoje: não há o que reencontrar, e o passo não
  // pode mandar a pessoa para uma revisão vazia.
  const recallDone = learnDone && (input.recalledToday >= FIRST_DAY_RECALLS || input.learningToday === 0)

  return [
    {
      id: 'learn',
      title: 'Conheça suas primeiras frases',
      description: `${FIRST_DAY_NEW_CARDS} frases novas do seu pack, no seu ritmo.`,
      minutes: 2,
      href: '/review',
      cta: 'Começar',
      done: learnDone,
      locked: false,
    },
    {
      id: 'practice',
      title: 'Jogue uma rodada',
      description: 'As mesmas frases pra escolher, ouvir, escrever e falar.',
      minutes: 2,
      href: input.practiceHref ?? '/blitz/play',
      cta: 'Jogar',
      done: practiceDone,
      locked: !learnDone,
    },
    {
      id: 'recall',
      title: 'Reencontre o que aprendeu',
      description: 'As frases de hoje voltam em minutos. Lembrar delas é o que fixa.',
      minutes: 1,
      href: '/review',
      cta: 'Revisar',
      done: recallDone,
      locked: !learnDone,
    },
  ]
}

export function getFirstDayPlan(input: FirstDayInput): FirstDayPlan {
  const steps = buildSteps(input)
  const doneCount = steps.filter((step) => step.done).length
  const complete = doneCount === steps.length

  // Sai de cena quando o dia um terminou, quando já houve estudo em outro dia, ou quando o usuário
  // já acumulou histórico suficiente para claramente não estar no primeiro dia. Sem pack não há
  // o que guiar — esse caso continua com o checklist de escolher um pack.
  const active =
    !input.studiedBefore &&
    input.hasAssignedPack &&
    !complete &&
    input.totalReviews < FIRST_DAY_NEW_CARDS * 4

  return {
    active,
    steps,
    nextStep: steps.find((step) => !step.done && !step.locked) ?? null,
    doneCount,
    totalMinutes: steps.reduce((sum, step) => sum + step.minutes, 0),
    complete,
  }
}

type DayProgress = {
  introducedBefore: number
  introducedToday: number
  unseenInRoutine: number
  recalledToday: number
  learningToday: number
  totalReviews: number
}

type DayAssignment = { status: string; assigned_date: string }

/**
 * Junta revisões e lições no formato do guia. Home, Trilha e Revisão passam por aqui para nunca
 * discordarem sobre qual é o próximo passo.
 */
export function firstDayInputFrom(options: {
  progress: DayProgress
  assignments: DayAssignment[]
  hasAssignedPack: boolean
  today: string
  practiceHref?: string
  /** A leitura das revisões falhou: sem prova de que é o primeiro dia, o guia não aparece. */
  progressUnavailable?: boolean
}): FirstDayInput {
  const { progress, assignments, today } = options
  const completed = assignments.filter((assignment) => isAssignmentCompleted(assignment.status))
  return {
    studiedBefore:
      Boolean(options.progressUnavailable) ||
      progress.introducedBefore > 0 ||
      completed.some((assignment) => assignment.assigned_date < today),
    hasAssignedPack: options.hasAssignedPack,
    introducedToday: progress.introducedToday,
    unseenPhrases: progress.unseenInRoutine,
    recalledToday: progress.recalledToday,
    learningToday: progress.learningToday,
    totalReviews: progress.totalReviews,
    completedAssignments: completed.length,
    practiceHref: options.practiceHref,
  }
}

/** A lição do passo de prática: a de hoje ou, se o plano do dia não nasceu, qualquer uma em aberto. */
export function firstPracticeHref(
  pendingToday: { id: string }[],
  all: { id: string; status: string }[]
): string | undefined {
  const lesson = pendingToday[0] ?? all.find((assignment) => !isAssignmentCompleted(assignment.status))
  return lesson ? `/play/${lesson.id}` : undefined
}
