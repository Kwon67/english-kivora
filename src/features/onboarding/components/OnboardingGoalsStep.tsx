'use client'

import { Loader2 } from 'lucide-react'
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
  onboardingActionRow,
  onboardingGoalLabelClass,
  onboardingGoalOptionClass,
  onboardingInterestChip,
  onboardingPrimaryButton,
  onboardingSecondaryButton,
} from '@/features/onboarding/lib/onboardingUi'
import OnboardingShell from './OnboardingShell'

type OnboardingGoalsStepProps = {
  selectedInterests: OnboardingInterestId[]
  dailyGoalMinutes: OnboardingDailyGoalMinutes
  studyExperience: StudyExperience | null
  placementLabel?: string | null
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
  placementLabel,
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

  return (
    <OnboardingShell
      step={4}
      totalSteps={5}
      title="Personalize sua rotina"
      subtitle="Escolha temas que você quer praticar e uma meta diária realista."
    >
      <div className="gm-ob-step" data-testid="onboarding-goals-step">
        {placementLabel ? (
          <div className="gm-ob-note">
            <p className="gm-prompt-label">
              Nível estimado pelo teste
            </p>
            <p className="gm-ob-level">{placementLabel}</p>
          </div>
        ) : skippedLevelTest ? (
          <div
            className="gm-ob-note"
            data-testid="onboarding-level-suggestion-banner"
          >
            <p className="gm-prompt-label">
              Nível ainda não avaliado
            </p>
            <p className="gm-ob-text">
              Sugerimos começar pelo <strong>Básico (A2)</strong>{' '}
              até você fazer o teste adaptativo.
            </p>
          </div>
        ) : null}

        <fieldset className="gm-ob-fieldset">
          <legend>Interesses</legend>
          <p className="gm-ob-hint">Selecione um ou mais temas.</p>
          <div className="gm-ob-chips">
            {ONBOARDING_INTEREST_OPTIONS.map((option) => {
              const selected = selectedInterests.includes(option.id)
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
                  {option.label}
                </button>
              )
            })}
          </div>
        </fieldset>

        <fieldset className="gm-ob-fieldset">
          <legend>Meta diária</legend>
          <p className="gm-ob-hint">
            Tempo médio que você quer dedicar por dia.
          </p>
          <div className="gm-ob-goals">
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
                >
                  <span className={onboardingGoalLabelClass}>{minutes} min</span>
                </button>
              )
            })}
          </div>
        </fieldset>

        <fieldset className="gm-ob-fieldset">
          <legend>Experiência de estudo (opcional)</legend>
          <p className="gm-ob-hint">
            Informe há quanto tempo estuda inglês.
          </p>
          <div className="gm-ob-chips">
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
                  className={onboardingInterestChip(selected)}
                  data-testid={`onboarding-goals-study-${option.id}`}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </fieldset>

        {error && <p role="alert" className="gm-alert">{error}</p>}
        <div className={onboardingActionRow}>
          <button
            type="button"
            disabled={loading || !canContinue}
            onClick={onContinue}
            className={onboardingPrimaryButton}
            data-testid="onboarding-goals-continue"
          >
            Continuar
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onBack}
            className={onboardingSecondaryButton}
          >
            Voltar
          </button>
        </div>

        {loading ? (
          <p className="gm-ob-status" aria-live="polite">
            <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden />
            Salvando...
          </p>
        ) : null}
      </div>
    </OnboardingShell>
  )
}