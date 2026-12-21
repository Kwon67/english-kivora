'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  Gauge,
  Layers,
  Loader2,
  Sprout,
  Target,
  UserRound,
} from 'lucide-react'
import { ANALYTICS_EVENT, trackEvent } from '@/lib/analytics'
import {
  assignOnboardingStarterPack,
  completeOnboardingSetup,
  getOnboardingStarterPackOptions,
  saveOnboardingPreferences,
  saveOnboardingSkipLevel,
} from '@/app/onboarding-actions'
import {
  CAT_LEVEL_BLOCK,
  CAT_LEVEL_PASS,
  CAT_MAX_QUESTIONS,
  type StudyExperience,
} from '@/features/onboarding/lib/catLevels'
import {
  ONBOARDING_DAILY_GOALS,
  type OnboardingDailyGoalMinutes,
  type OnboardingInterestId,
} from '@/features/onboarding/lib/onboardingInterests'
import type { OnboardingWizardStep } from '@/features/onboarding/lib/onboardingStatus'
import type { RankedStarterPack } from '@/features/onboarding/lib/suggestStarterPack'
import {
  onboardingMethodOptionClass,
  onboardingPrimaryButton,
} from '@/features/onboarding/lib/onboardingUi'
import type { KivoraCharacterId } from '@/features/profile/characters/characters'
import { notify } from '@/lib/toast'
import { leaveStep } from '../lib/stepMotion'
import CastStage from './CastStage'
import GuideNote from './GuideNote'
import OnboardingGoalsStep from './OnboardingGoalsStep'
import OnboardingPlacementStep, { type PlacementOutcome } from './OnboardingPlacementStep'
import OnboardingProfileStep from './OnboardingProfileStep'
import OnboardingShell from './OnboardingShell'
import OnboardingStarterPackStep from './OnboardingStarterPackStep'
import { onboardingConnectionError } from '../lib/onboardingConnectionError'

const TOTAL_STEPS = 6

const JOURNEY = [
  {
    icon: UserRound,
    title: 'Seu perfil',
    copy: 'Um nome e um personagem do Kivora pra estudar com você.',
  },
  {
    icon: Sprout,
    title: 'Você começa no A1',
    copy: 'Do zero, como todo aluno. Um teste rápido mostra se dá pra subir.',
  },
  {
    icon: Target,
    title: 'Seus temas e sua meta',
    copy: 'Viagem, trabalho, conversa. E 5, 10 ou 15 minutos por dia.',
  },
  {
    icon: Layers,
    title: 'Seu primeiro pack',
    copy: 'Frases prontas pra estudar hoje mesmo.',
  },
] as const

/** Confetti for the last tap: a short burst, then the home screen. Nothing at all under reduced motion. */
function celebrateFinish(target: Element | null) {
  if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  void Promise.all([import('canvas-confetti'), import('@/lib/celebrate')]).then(([{ default: confetti }, { burstFollowThrough }]) => {
    const fire = confetti.create(undefined, { resize: true, useWorker: false })
    void fire({
      disableForReducedMotion: true,
      particleCount: 46,
      spread: 70,
      startVelocity: 32,
      ticks: 170,
      scalar: 0.9,
      origin: { y: 0.72 },
      colors: ['#d6ee7c', '#40552f', '#1d2019', '#eef6cf'],
    })
    burstFollowThrough({ origin: { y: 0.72 }, target })
  }).catch(() => undefined)
}

type OnboardingClientProps = {
  initialStep: OnboardingWizardStep
  initialInterests?: OnboardingInterestId[]
  initialDailyGoalMinutes?: OnboardingDailyGoalMinutes
  initialStudyExperience?: StudyExperience | null
  initialName?: string
  initialCharacter?: KivoraCharacterId
}

export default function OnboardingClient({
  initialStep,
  initialInterests = [],
  initialDailyGoalMinutes = 10,
  initialStudyExperience = null,
  initialName = '',
  initialCharacter = 'panda',
}: OnboardingClientProps) {
  const router = useRouter()
  const [step, showStep] = useState<OnboardingWizardStep>(initialStep)
  const setStep = useCallback((next: OnboardingWizardStep) => leaveStep(() => showStep(next)), [])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedInterests, setSelectedInterests] = useState<OnboardingInterestId[]>(initialInterests)
  const [dailyGoalMinutes, setDailyGoalMinutes] =
    useState<OnboardingDailyGoalMinutes>(initialDailyGoalMinutes)
  const [studyExperience, setStudyExperience] = useState<StudyExperience | null>(
    initialStudyExperience
  )
  const [profileName, setProfileName] = useState(initialName)
  const [character, setCharacter] = useState(initialCharacter)
  const [placement, setPlacement] = useState<PlacementOutcome | null>(null)
  const [skippedLevelTest, setSkippedLevelTest] = useState(false)
  const [starterPackPreAssigned, setStarterPackPreAssigned] = useState(false)
  const [packOptions, setPackOptions] = useState<RankedStarterPack[]>([])
  const [recommendedPack, setRecommendedPack] = useState<RankedStarterPack | null>(null)
  const [selectedPackId, setSelectedPackId] = useState<string | null>(null)

  const finishAndRedirect = useCallback(() => {
    celebrateFinish(document.querySelector('[data-testid="onboarding-starter-pack-assign"]'))
    notify.success('Tudo pronto', {
      description: 'Sua jornada no Kivora começa agora.',
    })
    router.replace('/home')
    router.refresh()
  }, [router])

  const loadStarterPacks = useCallback(async (interests: OnboardingInterestId[]) => {
    setError('')
    setLoading(true)
    const result = await getOnboardingStarterPackOptions({ interests }).catch(onboardingConnectionError)
    setLoading(false)

    if (!result.ok) {
      setError(result.error)
      return null
    }

    const recommendedId = result.recommended?.id ?? result.packs[0]?.id ?? null
    setPackOptions(result.packs)
    setRecommendedPack(result.recommended)
    setSelectedPackId(recommendedId)
    return { recommendedId }
  }, [])

  useEffect(() => {
    if (initialStep !== 'starter-pack' || selectedInterests.length === 0) {
      return
    }

    void loadStarterPacks(selectedInterests)
  }, [initialStep, loadStarterPacks, selectedInterests])

  /** The recommended path: no test, everyone starts at A1. */
  async function handleStartAtA1() {
    setError('')
    setLoading(true)
    const result = await saveOnboardingSkipLevel().catch(onboardingConnectionError)
    setLoading(false)

    if (!result.ok) {
      setError(result.error)
      return
    }

    setPlacement(null)
    setSkippedLevelTest(true)
    setStarterPackPreAssigned(false)
    setStep('goals')
  }

  function handlePlacementComplete(result: PlacementOutcome) {
    // displayLabel is a CEFR band ("A2"), not free text the learner wrote.
    trackEvent(ANALYTICS_EVENT.PLACEMENT_DONE, {
      level: result.displayLabel,
      atCeiling: result.atCeiling,
    })
    setPlacement(result)
    setSkippedLevelTest(false)
    setStarterPackPreAssigned(false)
    setStep('goals')
  }

  function toggleInterest(id: OnboardingInterestId) {
    setSelectedInterests((current) => {
      if (current.includes(id)) {
        return current.filter((item) => item !== id)
      }
      return [...current, id]
    })
  }

  async function handleGoalsContinue() {
    if (selectedInterests.length === 0) {
      setError('Escolha pelo menos um tema.')
      return
    }

    if (!ONBOARDING_DAILY_GOALS.includes(dailyGoalMinutes)) {
      setError('Meta diária inválida.')
      return
    }

    setError('')
    setLoading(true)
    const saveResult = await saveOnboardingPreferences({
      interests: selectedInterests,
      dailyGoalMinutes,
      studyExperience,
    }).catch(onboardingConnectionError)
    setLoading(false)

    if (!saveResult.ok) {
      setError(saveResult.error)
      return
    }

    const options = await loadStarterPacks(selectedInterests)
    if (!options) return

    if (placement && options.recommendedId) {
      setLoading(true)
      const assignResult = await assignOnboardingStarterPack({ packId: options.recommendedId }).catch(onboardingConnectionError)
      setLoading(false)

      if (!assignResult.ok) {
        setError(assignResult.error)
        return
      }

      setStarterPackPreAssigned(true)
    }

    setStep('starter-pack')
  }

  async function handleComplete(assignPack: boolean) {
    setError('')
    setLoading(true)
    const result = await completeOnboardingSetup({
      assignPack: assignPack && !starterPackPreAssigned,
      packId: assignPack || starterPackPreAssigned ? selectedPackId : null,
      packAlreadyAssigned: starterPackPreAssigned,
      interests: selectedInterests,
      dailyGoalMinutes,
      studyExperience,
    }).catch(onboardingConnectionError)
    setLoading(false)

    if (!result.ok) {
      setError(result.error)
      return
    }

    trackEvent(ANALYTICS_EVENT.ONBOARDING_COMPLETED, {
      dailyGoalMinutes,
      studyExperience,
      interests: selectedInterests.length,
      assignedPack: Boolean(assignPack || starterPackPreAssigned),
    })
    finishAndRedirect()
  }

  if (step === 'welcome') {
    return (
      <OnboardingShell
        step={1}
        totalSteps={TOTAL_STEPS}
        title="Seu inglês começa aqui"
        subtitle="Em uns 3 minutos você monta seu perfil, escolhe o que quer praticar e já sai com as primeiras frases."
        hero={<CastStage />}
      >
        <div className="gm-ob-step" data-testid="onboarding-welcome-step">
          <ul className="gm-ob-journey">
            {JOURNEY.map(({ icon: Icon, title, copy }) => (
              <li key={title} data-ob-item>
                <span className="gm-ob-icon" data-ob-draw aria-hidden>
                  <Icon size={22} strokeWidth={1.5} />
                </span>
                <span className="gm-ob-journey-copy">
                  <span className="gm-ob-journey-title">{title}</span>
                  <span className="gm-ob-journey-desc">{copy}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="gm-ob-actions gm-ob-actions--dock" data-ob-item>
            <button
              type="button"
              onClick={() => setStep('profile')}
              className={onboardingPrimaryButton}
              data-testid="onboarding-welcome-start"
            >
              Começar
              <ArrowRight size={17} aria-hidden />
            </button>
          </div>
        </div>
      </OnboardingShell>
    )
  }

  if (step === 'profile') {
    return (
      <OnboardingProfileStep
        name={profileName}
        character={character}
        totalSteps={TOTAL_STEPS}
        onName={setProfileName}
        onCharacter={setCharacter}
        onBack={() => setStep('welcome')}
        onDone={() => setStep('method')}
      />
    )
  }

  if (step === 'method') {
    return (
      <OnboardingShell
        step={3}
        totalSteps={TOTAL_STEPS}
        title="Por onde você quer começar?"
        subtitle="Se você já estuda há um tempo, o teste rápido confirma se dá pra subir."
        guide={<GuideNote character={character} word="No rush!">Aqui todo mundo começa do zero.</GuideNote>}
      >
        <div className="gm-ob-step" data-testid="onboarding-method-step">
          <div className="gm-ob-options">
            <button
              type="button"
              disabled={loading}
              onClick={handleStartAtA1}
              className={`${onboardingMethodOptionClass} gm-ob-option--lead`}
              data-testid="onboarding-method-skip"
              data-ob-item
            >
              <span className="gm-ob-icon" data-ob-draw aria-hidden><Sprout size={22} strokeWidth={1.5} /></span>
              <span className="gm-ob-option-copy">
                <span className="gm-ob-option-kicker">Recomendado</span>
                <span className="gm-ob-option-title">Começar do zero, no A1</span>
                <span className="gm-ob-option-desc">
                  Frases curtas do dia a dia. O Kivora sobe de nível com você conforme você acerta.
                </span>
                <span className="kv-track" aria-hidden>
                  {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((level) => <span key={level}>{level}</span>)}
                </span>
              </span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => setStep('placement-test')}
              className={onboardingMethodOptionClass}
              data-testid="onboarding-method-placement"
              data-ob-item
            >
              <span className="gm-ob-icon" data-ob-draw aria-hidden><Gauge size={22} strokeWidth={1.5} /></span>
              <span className="gm-ob-option-copy">
                <span className="gm-ob-option-title">Fazer o teste rápido</span>
                <span className="gm-ob-option-desc">
                  Começa no A1 e só sobe quando você acerta {CAT_LEVEL_PASS} de {CAT_LEVEL_BLOCK} frases. Até {CAT_MAX_QUESTIONS} frases, uns 3 minutos.
                </span>
              </span>
            </button>
          </div>

          {error && <p role="alert" className="gm-alert">{error}</p>}
          {loading ? (
            <p className="gm-ob-status" aria-live="polite">
              <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden />
              Preparando o seu A1...
            </p>
          ) : null}

          <div className="gm-ob-actions" data-ob-item>
            <button
              type="button"
              disabled={loading}
              onClick={() => setStep('profile')}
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

  if (step === 'placement-test') {
    return (
      <OnboardingPlacementStep
        character={character}
        loading={loading}
        onBack={() => setStep('method')}
        onComplete={handlePlacementComplete}
      />
    )
  }

  if (step === 'goals') {
    return (
      <OnboardingGoalsStep
        character={character}
        selectedInterests={selectedInterests}
        dailyGoalMinutes={dailyGoalMinutes}
        studyExperience={studyExperience}
        error={error}
        placement={placement}
        skippedLevelTest={skippedLevelTest}
        loading={loading}
        onToggleInterest={toggleInterest}
        onSelectGoal={setDailyGoalMinutes}
        onSelectStudyExperience={setStudyExperience}
        onBack={() => { setError(''); setStep('method') }}
        onContinue={handleGoalsContinue}
      />
    )
  }

  return (
    <OnboardingStarterPackStep
      character={character}
      error={error}
      packs={packOptions}
      recommended={recommendedPack}
      selectedPackId={selectedPackId}
      loading={loading}
      isLoadingPacks={loading && packOptions.length === 0}
      preAssigned={starterPackPreAssigned}
      showStarterSuggestion={skippedLevelTest}
      onSelectPack={setSelectedPackId}
      onBack={() => { setError(''); setStep('goals') }}
      onAssign={() => handleComplete(true)}
      onSkip={() => handleComplete(false)}
    />
  )
}
