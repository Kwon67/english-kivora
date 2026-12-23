import { lessonName, phrases } from './dayPath'
import { BookOpen, Brain, CheckCircle2, GraduationCap, Repeat2, Zap, type LucideIcon } from 'lucide-react'
import type { ExamInvite } from '@/features/continuous/lib/types'

/**
 * Shared by the home (/home) and Trilhas (/courses): which single next step the student sees, so both pages always
 * point at the same place.
 */
export type HomePack = {
  name: string
  description: string | null
  level: string | null
}

export type HomeAssignment = {
  id: string
  pack_id: string
  assigned_date: string
  created_at: string | null
  status: string
  game_mode: string
  assigned_by: string
  packs: HomePack | null
  badges: { name: string; icon_name: string } | null
}

export type HomeStreak = {
  current_streak: number | null
  longest_streak: number | null
  last_activity_date: string | null
  streak_frozen_until: string | null
}

export type HomeQuest = {
  quest_type: string
  status: string
}

export type StreakStatus = 'normal' | 'risk' | 'lost'

export function getIncompleteQuestCounts(quests: HomeQuest[]) {
  const incomplete = quests.filter((quest) => quest.status !== 'completed')
  const incompleteBlitz = incomplete.filter(
    (quest) => quest.quest_type === 'blitz_session' || quest.quest_type === 'blitz_combo'
  )

  return {
    incompleteQuestCount: incomplete.length,
    incompleteBlitzQuestCount: incompleteBlitz.length,
  }
}

export function getBlitzHeroLabel(options: {
  streakStatus: StreakStatus
  incompleteBlitzQuestCount: number
  blitzBestScore: number
}) {
  if (options.streakStatus === 'risk') {
    return 'Salvar sequência'
  }
  if (options.incompleteBlitzQuestCount > 0) {
    return 'Fechar missões'
  }
  if (options.blitzBestScore > 0) {
    return 'Bater recorde'
  }
  return 'Jogar Blitz'
}

export type HomeAction = {
  href: string
  label: string
  icon: LucideIcon
}

export type HomePrimaryAction = HomeAction & {
  title: string
  /** The end of the title, when it carries the highlighter. */
  mark?: string
  description: string
}

/**
 * Single source of truth for the hero CTA: the badge above the title (kicker)
 * and the CTA itself always agree because they're derived from the same branch.
 */
export function resolvePrimaryHomeAction(options: {
  streakStatus: StreakStatus
  hasPendingReviews: boolean
  reviewDue: number
  /** How many of those the learner has never seen. */
  reviewNew?: number
  nextAssignment: HomeAssignment | undefined
  showBlitzCta: boolean
  blitzBestScore: number
  incompleteBlitzQuestCount: number
  /** As lições de hoje acabaram e o modo contínuo está aberto. */
  continuous?: boolean
  /** Hoje ainda cabe lição nova: sem isso, o convite não promete coisa nova. */
  roomForNew?: boolean
  /** Uma lição do plano já foi feita hoje: a próxima vem antes de voltar a revisar. */
  lessonDoneToday?: boolean
  exam?: ExamInvite | null
}): { action: HomePrimaryAction; kicker: string } {
  if (options.continuous && options.exam) {
    return {
      kicker: options.exam.reason === 'lessons-done' ? 'Você chegou' : 'Você está pronto',
      action: {
        href: `/exam/${options.exam.level}`,
        label: 'Ver a prova',
        title: `Hora da prova do ${options.exam.level}.`,
        mark: `prova do ${options.exam.level}.`,
        description: options.exam.reason === 'lessons-done'
          ? 'Todas as lições do nível estão feitas. Com 80% de acerto, abre o próximo.'
          : 'Sua prática já mostra o nível da prova. Com 80% de acerto, abre o próximo.',
        icon: GraduationCap,
      },
    }
  }
  if (options.continuous) {
    const risk = options.streakStatus === 'risk'
    return {
      kicker: risk ? 'Ainda dá tempo' : 'Se quiser mais',
      action: {
        href: '/continuar',
        label: 'Continuar praticando',
        title: risk ? 'Não perca sua sequência.' : 'Continue praticando.',
        mark: risk ? 'sua sequência.' : 'praticando.',
        description: risk
          ? 'Uma rodada de 3 minutos hoje já segura o ritmo.'
          : options.roomForNew ? 'Rodadas de 3 minutos com frases novas, o que escapou e um desafio.' : 'Rodadas de 3 minutos com o que escapou, cada vez um passo mais difícil.',
        icon: Repeat2,
      },
    }
  }
  if (options.streakStatus === 'risk' && !options.hasPendingReviews) {
    return {
      kicker: 'Ainda dá tempo',
      action: {
        href: '/blitz/play',
        label: 'Jogar Blitz agora',
        title: 'Não perca sua sequência.',
        mark: 'sua sequência.',
        description: 'Uma partida rápida hoje já segura o ritmo.',
        icon: Zap,
      },
    }
  }
  if (options.hasPendingReviews && !(options.lessonDoneToday && options.nextAssignment)) {
    // The queue also brings phrases the learner has never seen, and nobody remembers what they never met.
    const fresh = Math.min(options.reviewNew ?? 0, options.reviewDue)
    const back = options.reviewDue - fresh
    const amount = back === 0 ? `${phrases(fresh)} ${fresh === 1 ? 'nova' : 'novas'}.` : `${phrases(options.reviewDue)}.`
    return {
      kicker: 'Agora',
      action: {
        href: '/review',
        label: back === 0 ? 'Começar' : 'Revisar agora',
        title: `${back === 0 ? 'Conheça' : fresh > 0 ? 'Hora de estudar' : 'Hora de lembrar'} ${amount}`,
        mark: amount,
        description: back === 0 ? 'Do seu nível, uma de cada vez.'
          : fresh > 0 ? `${back} que você já viu e ${fresh} ${fresh === 1 ? 'nova' : 'novas'}.`
            : back === 1 ? 'Ela volta bem na hora em que você ia esquecer.' : 'Elas voltam bem na hora em que você ia esquecer.',
        icon: Brain,
      },
    }
  }
  if (options.nextAssignment) {
    return {
      kicker: 'Lição de hoje',
      action: {
        href: `/play/${options.nextAssignment.id}`,
        label: 'Começar lição',
        title: lessonName(options.nextAssignment.packs?.name),
        description: options.nextAssignment.packs?.description || 'Sua lição de hoje está pronta.',
        icon: BookOpen,
      },
    }
  }
  if (options.showBlitzCta) {
    return {
      kicker: 'Se quiser mais',
      action: {
        href: '/blitz/play',
        label: 'Jogar Blitz',
        title: options.blitzBestScore > 0 ? `Bata seu recorde de ${options.blitzBestScore} pontos.` : 'Que tal um desafio rápido?',
        mark: options.blitzBestScore > 0 ? `${options.blitzBestScore} pontos.` : 'desafio rápido?',
        description:
          options.incompleteBlitzQuestCount > 0
            ? `Falta${options.incompleteBlitzQuestCount === 1 ? '' : 'm'} ${options.incompleteBlitzQuestCount} ${options.incompleteBlitzQuestCount === 1 ? 'missão' : 'missões'} de Blitz para fechar o dia.`
            : 'Não é obrigatório. É só pra se divertir com o que já sabe.',
        icon: Zap,
      },
    }
  }
  return {
    kicker: 'Tudo em dia',
    action: {
      href: '/history',
      label: 'Ver meu progresso',
      title: 'Por hoje é só.',
      mark: 'é só.',
      description: 'Veja o quanto você já andou ou escolha um tema novo.',
      icon: CheckCircle2,
    },
  }
}
