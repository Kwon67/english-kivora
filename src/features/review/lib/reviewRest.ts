import { APP_TIME_ZONE, getAppDateString } from '@/lib/timezone'

export type ReviewRestInput = {
  /** Respostas dadas nesta sessão. */
  completed: number
  firstDay: boolean
  nextLesson: { href: string; name: string | null } | null
  /** Quando a próxima frase já estudada volta. */
  nextDueAt: string | null
  dueTomorrow: number
  neverStudied: boolean
  /** As lições de hoje acabaram e dá pra continuar com coisa nova. */
  canContinue?: boolean
}

export type ReviewRest = {
  kind: 'step-done' | 'session-done' | 'practice-next' | 'lesson-next' | 'waiting' | 'start' | 'clear'
  eyebrow: string
  title: string
  accent: string
  text: string
  primary: { href: string; label: string }
  secondary?: { href: string; label: string }
}

function appClock(iso: string) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: APP_TIME_ZONE, hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
}

const CONTINUE = { href: '/continuar', label: 'Continuar praticando' }
const HOME = { href: '/home', label: 'Voltar ao início' }

/**
 * A Revisão sem frases na mão, dita como é.
 *
 * "Tudo em dia" era a única mensagem e aparecia também para quem acabou de criar a conta, para quem
 * tinha a lição do dia parada e para quem tinha frase voltando em minutos. Agora só sobra para quem
 * de fato não tem mais nada hoje.
 */
export function resolveReviewRest(input: ReviewRestInput, now = new Date()): ReviewRest {
  const { completed, firstDay, nextLesson, nextDueAt } = input
  const answers = `${completed} ${completed === 1 ? 'resposta salva' : 'respostas salvas'}`
  const returnsToday = nextDueAt && getAppDateString(nextDueAt) === getAppDateString(now) ? appClock(nextDueAt) : null

  if (completed > 0 && firstDay && nextLesson) {
    return {
      kind: 'step-done', eyebrow: 'Primeiro passo feito', title: 'Agora use', accent: 'essas frases.',
      text: `${answers}. A próxima rodada traz as mesmas frases pra escolher, ouvir, escrever e falar.`,
      primary: { href: nextLesson.href, label: 'Jogar a rodada' }, secondary: HOME,
    }
  }
  if (completed > 0) {
    const onward = nextLesson ? { href: nextLesson.href, label: 'Começar a lição' } : input.canContinue ? CONTINUE : null
    return {
      kind: 'session-done', eyebrow: 'Sessão concluída', title: 'Bom', accent: 'trabalho.',
      text: `${answers}. ${nextLesson ? 'Agora vem coisa nova: a lição de hoje.' : 'As próximas voltam no momento certo.'}`,
      ...(onward ? { primary: onward, secondary: HOME } : { primary: HOME }),
    }
  }
  if (nextLesson && firstDay) {
    return {
      kind: 'practice-next', eyebrow: 'Primeiro dia', title: 'Falta jogar', accent: 'a rodada.',
      text: `Você já conheceu as frases de hoje${returnsToday ? `, e elas voltam às ${returnsToday}` : ''}. Agora pratique com elas.`,
      primary: { href: nextLesson.href, label: 'Jogar a rodada' }, secondary: HOME,
    }
  }
  if (nextLesson) {
    return {
      kind: 'lesson-next', eyebrow: 'Nenhuma frase pra revisar', title: 'Falta a lição', accent: 'de hoje.',
      text: nextLesson.name ? `“${nextLesson.name}” está pronta pra você.` : 'Ela está pronta pra você.',
      primary: { href: nextLesson.href, label: 'Começar a lição' }, secondary: HOME,
    }
  }
  if (returnsToday) {
    return {
      kind: 'waiting', eyebrow: 'Pausa para fixar', title: 'Volte às', accent: `${returnsToday}.`,
      text: 'As frases que você acabou de estudar voltam nessa hora. Lembrar pouco antes de esquecer é o que fixa.',
      ...(input.canContinue ? { primary: CONTINUE, secondary: HOME } : { primary: HOME }),
    }
  }
  if (input.neverStudied) {
    return {
      kind: 'start', eyebrow: 'Primeiro dia', title: 'Vamos à sua', accent: 'primeira lição.',
      text: 'Você ainda não tem frases pra revisar. Elas chegam assim que você estudar a primeira lição da trilha.',
      primary: { href: '/courses', label: 'Ver minha trilha' }, secondary: HOME,
    }
  }
  if (input.canContinue) {
    return {
      kind: 'clear', eyebrow: 'Revisão em dia', title: 'Tudo', accent: 'em dia.',
      text: `Nada esperando por você agora${input.dueTomorrow > 0 ? `, e amanhã ${input.dueTomorrow === 1 ? 'volta 1 frase' : `voltam ${input.dueTomorrow} frases`}` : ''}. Dá pra seguir com coisa nova.`,
      primary: CONTINUE, secondary: HOME,
    }
  }
  return {
    kind: 'clear', eyebrow: 'Revisão em dia', title: 'Tudo', accent: 'em dia.',
    text: input.dueTomorrow > 0
      ? `Nada esperando por você agora. Amanhã ${input.dueTomorrow === 1 ? 'volta 1 frase' : `voltam ${input.dueTomorrow} frases`}.`
      : 'Nada esperando por você agora. Que tal usar o inglês numa situação nova?',
    primary: { href: '/today', label: 'Praticar em contexto' }, secondary: { href: '/library', label: 'Abrir coleção' },
  }
}
