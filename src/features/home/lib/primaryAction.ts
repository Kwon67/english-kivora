import { BookOpen, Brain, CheckCircle2, Zap, type LucideIcon } from 'lucide-react'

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
  nextAssignment: HomeAssignment | undefined
  showBlitzCta: boolean
  blitzBestScore: number
  incompleteBlitzQuestCount: number
}): { action: HomePrimaryAction; kicker: string } {
  if (options.streakStatus === 'risk' && !options.hasPendingReviews) {
    return {
      kicker: 'Sequência em risco',
      action: {
        href: '/blitz/play',
        label: 'Jogar Blitz agora',
        title: 'Sua sequência está em risco.',
        description: 'Jogue uma partida rápida hoje para manter seu ritmo.',
        icon: Zap,
      },
    }
  }
  if (options.hasPendingReviews) {
    return {
      kicker: 'Revisão curta',
      action: {
        href: '/review',
        label: 'Revisar agora',
        title: 'Sua revisão curta está pronta.',
        description: `${options.reviewDue} frase${options.reviewDue === 1 ? '' : 's'} esperando por você.`,
        icon: Brain,
      },
    }
  }
  if (options.nextAssignment) {
    return {
      kicker: 'Próxima lição',
      action: {
        href: `/play/${options.nextAssignment.id}`,
        label: 'Começar atividade',
        title: options.nextAssignment.packs?.name || 'Sessão pronta para hoje.',
        description: options.nextAssignment.packs?.description || 'Sessão pronta para hoje.',
        icon: BookOpen,
      },
    }
  }
  if (options.showBlitzCta) {
    return {
      kicker: 'Blitz do dia',
      action: {
        href: '/blitz/play',
        label: 'Jogar Blitz',
        title:
          options.blitzBestScore > 0
            ? `Bater seu recorde de ${options.blitzBestScore} pontos.`
            : 'Desafio relâmpago para manter o ritmo.',
        description:
          options.incompleteBlitzQuestCount > 0
            ? `Falta${options.incompleteBlitzQuestCount === 1 ? '' : 'm'} ${options.incompleteBlitzQuestCount} missão${options.incompleteBlitzQuestCount === 1 ? '' : 'ões'} de Blitz para fechar o dia.`
            : 'Tudo em dia. Um Blitz mantém o ritmo.',
        icon: Zap,
      },
    }
  }
  return {
    kicker: 'Tudo em dia',
    action: {
      href: '/history',
      label: 'Ver histórico',
      title: 'Tudo em dia por agora.',
      description: 'Acompanhe sua evolução ou explore novos conteúdos.',
      icon: CheckCircle2,
    },
  }
}
