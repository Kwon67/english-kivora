'use client'

import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Clapperboard,
  GraduationCap,
  Loader2,
  MessagesSquare,
  Plane,
  Sprout,
  Gauge,
  type LucideIcon,
} from 'lucide-react'
import { CEFR_LEVEL_LABELS } from '@/features/cefr/lib/cefrLevels'
import {
  STUDY_EXPERIENCE_OPTIONS,
  type StudyExperience,
} from '@/features/onboarding/lib/catLevels'
import {
  ONBOARDING_DAILY_GOALS,
  ONBOARDING_INTEREST_OPTIONS,
  type OnboardingDailyGoalMinutes,
  type OnboardingInterestId,
} from '@/features/onboarding/lib/onboardingInterests'
import {
  onboardingGoalLabelClass,
  onboardingGoalOptionClass,
  onboardingInterestChip,
  onboardingPrimaryButton,
} from '@/features/onboarding/lib/onboardingUi'
import OnboardingShell from './OnboardingShell'
import type { PlacementOutcome } from './OnboardingPlacementStep'

const INTEREST_ICONS: Record<OnboardingInterestId, LucideIcon> = {
  travel: Plane,
  work: Briefcase,
  grammar: BookOpen,
  conversation: MessagesSquare,
  exam: GraduationCap,
  culture: Clapperboard,
}

const GOAL_PACE: Record<OnboardingDailyGoalMinutes, string> = {
  5: 'Leve',
  10: 'Equilibrado',
  15: 'Intenso',
}

type OnboardingGoalsStepProps = {
  selectedInterests: OnboardingInterestId[]
  dailyGoalMinutes: OnboardingDailyGoalMinutes
  studyExperience: StudyExperience | null
  placement?: PlacementOutcome | null
  skippedLevelTest?: boolean
  loading: boolean
  error?: string
  onToggleInterest: (id: OnboardingInterestId) => void
  onSelectGoal: (minutes: OnboardingDailyGoalMinutes) => void
  onSelectStudyExperience: (value: StudyExperience | null) => void
  onBack: () => void
  onContinue: () => void
}

export default function OnboardingGoalsStep({
  selectedInterests,
  dailyGoalMinutes,
  studyExperience,
  placement,
  skippedLevelTest = false,
  loading,
  error,
  onToggleInterest,
  onSelectGoal,
  onSelectStudyExperience,
  onBack,
  onContinue,
}: OnboardingGoalsStepProps) {
  const canContinue = selectedInterests.length > 0

  const levelNote = placement ? (
    <p className="gm-ob-meta">
      <Gauge size={15} strokeWidth={1.75} aria-hidden />
      Seu nível: <strong>{placement.displayLabel}</strong> · {CEFR_LEVEL_LABELS[placement.level]}
    </p>
  ) : skippedLevelTest ? (
    <p className="gm-ob-meta" data-testid="onboarding-level-suggestion-banner">
      <Sprout size={15} strokeWidth={1.75} aria-hidden />
      Você começa no <strong>A1</strong> · Iniciante
    </p>
  ) : null

  return (
    <OnboardingShell
      step={5}
      totalSteps={6}
      title="Monte sua rotina"
      subtitle="Escolha o que quer praticar e quanto tempo tem por dia. Dá pra mudar tudo depois, no seu perfil."
      aside={levelNote}
    >
      <div className="gm-ob-step" data-testid="onboarding-goals-step">
        <fieldset className="gm-ob-fieldset" data-ob-item>
          <legend>O que você quer praticar?</legend>
          <p className="gm-ob-hint">Escolha um ou mais temas.</p>
          <div className="gm-ob-chips">
            {ONBOARDING_INTEREST_OPTIONS.map((option) => {
              const selected = selectedInterests.includes(option.id)
              const Icon = INTEREST_ICONS[option.id]
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={loading}
                  aria-pressed={selected}
                  onClick={() => onToggleInterest(option.id)}
                  className={onboardingInterestChip(selected)}
                  data-testid={`onboarding-interest-${option.id}`}
                >
                  <Icon size={16} strokeWidth={1.75} aria-hidden />
                  {option.label}
                </button>
              )
            })}
          </div>
        </fieldset>

        <fieldset className="gm-ob-fieldset" data-ob-item>
          <legend>Quanto tempo por dia?</legend>
          <p className="gm-ob-hint">Pouco todo dia rende mais que muito de vez em quando.</p>
          <div className="gm-ob-goals" data-elastic-pill>
            {ONBOARDING_DAILY_GOALS.map((minutes) => {
              const selected = dailyGoalMinutes === minutes
              return (
                <button
                  key={minutes}
                  type="button"
                  disabled={loading}
                  aria-pressed={selected}
                  onClick={() => onSelectGoal(minutes)}
                  className={onboardingGoalOptionClass(selected)}
                  data-testid={`onboarding-goal-${minutes}`}
                >
                  <span className={onboardingGoalLabelClass}>
                    {minutes}
                    <small>min</small>
                  </span>
                  <span className="gm-ob-goal-pace">{GOAL_PACE[minutes]}</span>
                </button>
              )
            })}
          </div>
        </fieldset>

        <fieldset className="gm-ob-fieldset" data-ob-item>
          <legend>Há quanto tempo você estuda inglês?</legend>
          <p className="gm-ob-hint">Opcional. Ajuda a gente a sugerir o ritmo, não muda o seu nível.</p>
          <div className="gm-ob-segmented" data-elastic-pill>
            {STUDY_EXPERIENCE_OPTIONS.map((option) => {
              const selected = studyExperience === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={loading}
                  aria-pressed={selected}
                  onClick={() =>
                    onSelectStudyExperience(selected ? null : option.id)
                  }
                  data-testid={`onboarding-goals-study-${option.id}`}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </fieldset>

        {error && <p role="alert" className="gm-alert">{error}</p>}
        {loading ? (
          <p className="gm-ob-status" aria-live="polite">
            <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden />
            Escolhendo seu primeiro pack...
          </p>
        ) : null}

        <div className="gm-ob-actions gm-ob-actions--dock" data-ob-item>
          <button
            type="button"
            disabled={loading || !canContinue}
            onClick={onContinue}
            className={onboardingPrimaryButton}
            data-testid="onboarding-goals-continue"
          >
            Continuar
            <ArrowRight size={17} aria-hidden />
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onBack}
            className="gm-back"
          >
            <ArrowLeft size={16} aria-hidden />
            Voltar
          </button>
        </div>
      </div>
    </OnboardingShell>
  )
}
