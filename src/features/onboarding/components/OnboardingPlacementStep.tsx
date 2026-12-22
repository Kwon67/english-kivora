'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Gauge,
  Languages,
  Loader2,
  Repeat2,
  TrendingUp,
} from 'lucide-react'
import {
  finalizeCatSession,
  getCatQuestion,
  saveOnboardingPlacementResult,
  submitCatAnswer,
  type CatQuestionClient,
} from '@/app/onboarding-actions'
import { CEFR_LEVEL_LABELS } from '@/features/cefr/lib/cefrLevels'
import {
  CAT_LEVEL_BLOCK,
  CAT_LEVEL_PASS,
  CAT_LEVELS,
  CAT_MAX_QUESTIONS,
  type CatLevel,
} from '@/features/onboarding/lib/catLevels'
import {
  catLevelProgress,
  type CatEstimate,
  type CatSessionState,
} from '@/features/onboarding/lib/catScoring'
import {
  onboardingPlacementOptionClass,
  onboardingPlacementOptionTextClass,
  onboardingPlacementPromptClass,
  onboardingPrimaryButton,
} from '@/features/onboarding/lib/onboardingUi'
import { gsap, useGSAP } from '@/lib/gsap'
import { duration, ease } from '@/lib/motion-tokens'
import CharacterAvatar from '@/features/profile/components/CharacterAvatar'
import type { KivoraCharacterId } from '@/features/profile/characters/characters'
import { leaveStep } from '../lib/stepMotion'
import GuideNote from './GuideNote'
import OnboardingShell from './OnboardingShell'
import { onboardingConnectionError } from '../lib/onboardingConnectionError'

const ANSWER_FEEDBACK_MS = 320

export type PlacementOutcome = {
  level: CatLevel
  displayLabel: string
  atCeiling: boolean
  partial: boolean
}

type OnboardingPlacementStepProps = {
  character: KivoraCharacterId
  loading: boolean
  onBack: () => void
  onComplete: (result: PlacementOutcome) => void
}

const LEVEL_MEANING: Record<CatLevel, string> = {
  A1: 'Você vai construir a base: frases curtas do dia a dia, apresentações, números e pedidos simples. É o ponto de partida de todo mundo aqui.',
  A2: 'Você já entende frases do cotidiano. Agora é ganhar segurança pra falar de rotina, compras, planos e o que aconteceu ontem.',
  B1: 'Você se vira bem no dia a dia. O próximo passo é conversar sobre opiniões, viagens e trabalho com mais naturalidade.',
  B2: 'Você entende textos e conversas mais longas. O foco agora é precisão, vocabulário mais rico e expressões naturais.',
}

const TEST_FACTS = [
  { icon: TrendingUp, title: 'Começa no A1', copy: `Você só sobe de nível acertando ${CAT_LEVEL_PASS} de ${CAT_LEVEL_BLOCK} frases.` },
  { icon: Repeat2, title: 'Nos dois sentidos', copy: 'Inglês pra português e português pra inglês.' },
  { icon: Clock, title: `Até ${CAT_MAX_QUESTIONS} frases`, copy: 'Uns 3 minutos. O teste para sozinho quando encontra seu nível.' },
] as const

function LevelLadder({ session }: { session: CatSessionState | null }) {
  const progress = catLevelProgress(session?.answers ?? [])
  return (
    <ol className="gm-ob-ladder" aria-label="Níveis do teste">
      {progress.map((item) => (
        <li key={item.level} data-state={item.status} aria-current={item.status === 'current' ? 'step' : undefined}>
          <span className="gm-ob-ladder-bar" aria-hidden>
            <span />
          </span>
          <span className="gm-ob-ladder-level">
            {item.status === 'passed' ? <Check size={13} strokeWidth={2.25} aria-hidden /> : null}
            {item.level}
          </span>
          <span className="sr-only">
            {item.status === 'passed'
              ? 'concluído'
              : item.status === 'current'
                ? `${item.correct} de ${CAT_LEVEL_PASS} acertos`
                : item.status === 'stopped'
                  ? 'parou aqui'
                  : 'ainda não'}
          </span>
          {item.status === 'current' ? (
            <span className="gm-ob-ladder-ticks" aria-hidden>
              {Array.from({ length: CAT_LEVEL_PASS }, (_, index) => (
                <span key={index} data-on={index < item.correct ? '' : undefined} />
              ))}
            </span>
          ) : null}
        </li>
      ))}
    </ol>
  )
}

function LevelScale({ level, atCeiling }: { level: CatLevel; atCeiling: boolean }) {
  const reached = CAT_LEVELS.indexOf(level)
  return (
    <ol className="gm-ob-scale" aria-label="Escala de níveis">
      {CAT_LEVELS.map((item, index) => (
        <li key={item} data-state={index < reached ? 'done' : index === reached ? 'here' : 'next'}>
          <span className="gm-ob-scale-bar" aria-hidden />
          <span className="gm-ob-scale-level">{item}{index === reached && atCeiling ? '+' : ''}</span>
          <span className="gm-ob-scale-name">{CEFR_LEVEL_LABELS[item]}</span>
        </li>
      ))}
    </ol>
  )
}

export default function OnboardingPlacementStep({
  character,
  loading,
  onBack,
  onComplete,
}: OnboardingPlacementStepProps) {
  const [error, setError] = useState('')
  const prompt = useRef<HTMLHeadingElement>(null)
  const questionArea = useRef<HTMLDivElement>(null)
  const resultArea = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<'intro' | 'test' | 'result'>('intro')
  const [session, setSession] = useState<CatSessionState | null>(null)
  const [displayItem, setDisplayItem] = useState<CatQuestionClient | null>(null)
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [isLoadingQuestion, setIsLoadingQuestion] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [levelUp, setLevelUp] = useState<CatLevel | null>(null)
  const [unsavedEstimate, setUnsavedEstimate] = useState<{ estimate: CatEstimate; abandoned: boolean } | null>(null)
  const [outcome, setOutcome] = useState<PlacementOutcome | null>(null)
  const questionStartedAtRef = useRef<number>(0)

  const answeredQuestions = session?.answers.length ?? 0
  const focusLevel: CatLevel = session?.focusLevel ?? 'A1'
  const isAdvancing = selectedIndex !== null

  const loadFirstQuestion = useCallback(async () => {
    setError('')
    setIsLoadingQuestion(true)
    const result = await getCatQuestion({ studyExperience: null }).catch(onboardingConnectionError)
    setIsLoadingQuestion(false)

    if (!result.ok) {
      setError(result.error)
      return false
    }

    setSession(result.session)
    setDisplayItem(result.question)
    questionStartedAtRef.current = window.performance.now()
    return true
  }, [])

  useEffect(() => {
    if (phase !== 'test' || session || isLoadingQuestion || error) return
    void loadFirstQuestion()
  }, [phase, session, isLoadingQuestion, loadFirstQuestion, error])

  useEffect(() => {
    if (displayItem) prompt.current?.focus({ preventScroll: true })
  }, [displayItem])

  // Each new phrase slides in: the prompt first, then its answers. The old one is already gone by then.
  useGSAP(() => {
    const area = questionArea.current
    if (!area || !displayItem) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      // The answers carry a CSS transition for their press. Left on, it drags every frame of the entrance.
      gsap.set(area.querySelectorAll('.gm-ob-answer'), { transition: 'none' })
      const tl = gsap.timeline({ defaults: { ease: ease.reveal } })
      tl.from(area.querySelectorAll('.gm-ob-instruction, .gm-ob-prompt'), { opacity: 0, x: 18, duration: duration.question, stagger: 0.04 })
        .from(area.querySelectorAll('.gm-ob-answer'), { opacity: 0, y: 12, duration: duration.question, stagger: 0.045, clearProps: 'opacity,transform,transition' }, 0.08)
    })
    return () => media.revert()
  }, { dependencies: [displayItem?.cardId], revertOnUpdate: true })

  // The result: the level letters land, the scale fills up to them, and a finished test gets its confetti.
  useGSAP(() => {
    const area = resultArea.current
    if (!area || phase !== 'result' || !outcome) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = gsap.timeline({ defaults: { ease: ease.reveal } })
      tl.from(area.querySelector('.gm-ob-result-level'), { opacity: 0, yPercent: 40, scale: 0.94, duration: duration.title, ease: ease.title }, 0.15)
        .from(area.querySelectorAll('.gm-ob-scale-bar'), { scaleX: 0, transformOrigin: 'left center', duration: 0.55, stagger: 0.12, ease: ease.out }, 0.35)
        .from(area.querySelectorAll('.gm-ob-scale-level, .gm-ob-scale-name'), { opacity: 0, y: 6, duration: 0.4, stagger: 0.04 }, 0.45)
    })
    if (!outcome.partial && window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      const timer = window.setTimeout(() => {
        void Promise.all([import('canvas-confetti'), import('@/lib/celebrate')]).then(([{ default: confetti }, { burstFollowThrough }]) => {
          const fire = confetti.create(undefined, { resize: true, useWorker: false })
          const target = area.querySelector('.gm-ob-result-level')
          const rect = target?.getBoundingClientRect()
          const origin = rect
            ? { x: (rect.left + rect.width / 2) / window.innerWidth, y: (rect.top + rect.height / 2) / window.innerHeight }
            : { y: 0.4 }
          void fire({
            disableForReducedMotion: true,
            particleCount: 34,
            spread: 64,
            startVelocity: 26,
            ticks: 160,
            scalar: 0.85,
            origin,
            colors: ['#d6ee7c', '#40552f', '#1d2019', '#eef6cf'],
          })
          burstFollowThrough({ origin, target })
        }).catch(() => undefined)
      }, 620)
      return () => { window.clearTimeout(timer); media.revert() }
    }
    return () => media.revert()
  }, { dependencies: [phase, outcome?.level], revertOnUpdate: true })

  async function finalizePlacement(estimate: CatEstimate, abandoned = false) {
    setError('')
    setIsSubmitting(true)
    const saveResult = await saveOnboardingPlacementResult({
      level: estimate.level,
      confidence: estimate.confidence,
      atCeiling: estimate.atCeiling,
    }).catch(onboardingConnectionError)
    setIsSubmitting(false)

    if (!saveResult.ok) {
      setUnsavedEstimate({ estimate, abandoned })
      setError(saveResult.error)
      return
    }

    setUnsavedEstimate(null)
    setOutcome({
      level: estimate.level,
      displayLabel: estimate.displayLabel,
      atCeiling: estimate.atCeiling,
      partial: abandoned,
    })
    leaveStep(() => setPhase('result'))
  }

  async function handleSelectOption(index: number) {
    if (!displayItem || !session || loading || isAdvancing || isSubmitting) return

    setError('')
    setSelectedIndex(index)
    const responseTimeMs = Math.max(0, Math.round(window.performance.now() - questionStartedAtRef.current))
    const levelBefore = session.focusLevel

    window.setTimeout(async () => {
      const selectedOption = displayItem.options[index]
      const result = await submitCatAnswer({
        cardId: displayItem.cardId,
        selectedOption,
        responseTimeMs,
        session,
      }).catch(onboardingConnectionError)

      setSelectedIndex(null)

      if (!result.ok) {
        setError(result.error)
        return
      }

      setSession(result.session)

      if (result.finished && result.estimate) {
        await finalizePlacement(result.estimate)
        return
      }

      if (result.nextQuestion) {
        setLevelUp(result.session.focusLevel !== levelBefore ? result.session.focusLevel : null)
        setDisplayItem(result.nextQuestion)
        questionStartedAtRef.current = window.performance.now()
        return
      }

      setError('Não foi possível carregar a próxima pergunta.')
    }, ANSWER_FEEDBACK_MS)
  }

  async function handleAbandonTest() {
    if (!session || session.answers.length === 0) {
      onBack()
      return
    }

    setError('')
    setIsSubmitting(true)
    const result = await finalizeCatSession({ session, abandoned: true }).catch(onboardingConnectionError)
    setIsSubmitting(false)

    if (!result.ok) {
      setError(result.error)
      return
    }

    await finalizePlacement(result.estimate, true)
  }

  if (phase === 'intro') {
    return (
      <OnboardingShell
        step={4}
        totalSteps={6}
        title="Teste rápido de nível"
        accentWords={2}
        subtitle="Cada nível tem 5 frases. O resultado mostra o que você já domina de verdade, não o que acertou no chute."
        guide={<GuideNote character={character} word="Let's see!">É opcional, e errar não tira nada de você.</GuideNote>}
      >
        <div className="gm-ob-step" data-testid="onboarding-placement-intro">
          <ul className="gm-ob-journey">
            {TEST_FACTS.map(({ icon: Icon, title, copy }) => (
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
              disabled={loading}
              onClick={() => leaveStep(() => setPhase('test'))}
              className={onboardingPrimaryButton}
              data-testid="onboarding-placement-start"
            >
              Começar o teste
              <ArrowRight size={17} aria-hidden />
            </button>
            <button type="button" disabled={loading} onClick={onBack} className="gm-back">
              <ArrowLeft size={16} aria-hidden />
              Voltar
            </button>
          </div>
        </div>
      </OnboardingShell>
    )
  }

  if (phase === 'result' && outcome) {
    const label = CEFR_LEVEL_LABELS[outcome.level]
    return (
      <OnboardingShell
        step={4}
        totalSteps={6}
        layout="focus"
        eyebrow={outcome.partial ? 'Resultado parcial' : 'Resultado do teste'}
        title={`Você começa no ${outcome.displayLabel}`}
        subtitle={LEVEL_MEANING[outcome.level]}
        motionKey="placement-result"
        guide={<GuideNote character={character} word={outcome.partial ? 'Good start!' : 'Well done!'}>{outcome.partial ? 'Esse é o seu ponto de partida.' : 'Você terminou o teste.'}</GuideNote>}
      >
        <div className="gm-ob-step" data-testid="onboarding-placement-result" ref={resultArea}>
          <div className="gm-ob-result" data-ob-item>
            <p className="gm-ob-result-level" aria-hidden>{outcome.displayLabel}</p>
            <p className="gm-ob-result-name">{label}</p>
            <LevelScale level={outcome.level} atCeiling={outcome.atCeiling} />
          </div>

          {outcome.partial ? (
            <p className="gm-ob-text" data-ob-item>
              Você saiu antes do fim, então contamos só os níveis que completou.
            </p>
          ) : outcome.level === 'A1' ? (
            <p className="gm-ob-text" data-ob-item>
              Começar no A1 é o caminho certo. Conforme você acerta as revisões, o Kivora libera o próximo nível.
            </p>
          ) : (
            <p className="gm-ob-text" data-ob-item>
              Você passou de nível acertando pelo menos {CAT_LEVEL_PASS} de {CAT_LEVEL_BLOCK} frases em cada um.
            </p>
          )}

          <div className="gm-ob-actions gm-ob-actions--dock" data-ob-item>
            <button
              type="button"
              onClick={() => onComplete(outcome)}
              className={onboardingPrimaryButton}
              data-testid="onboarding-placement-continue"
            >
              Montar minha rotina
              <ArrowRight size={17} aria-hidden />
            </button>
          </div>
        </div>
      </OnboardingShell>
    )
  }

  return (
    <OnboardingShell
      step={4}
      totalSteps={6}
      layout="focus"
      eyebrow={`Teste rápido · ${answeredQuestions} de até ${CAT_MAX_QUESTIONS}`}
      title={`Frases do ${focusLevel}`}
      subtitle={`${CEFR_LEVEL_LABELS[focusLevel]}. Acerte ${CAT_LEVEL_PASS} de ${CAT_LEVEL_BLOCK} pra subir.`}
      motionKey={`placement-${focusLevel}`}
    >
      <div className="gm-ob-step gm-ob-test" data-testid="onboarding-placement-step">
        <div className="gm-ob-test-head" data-ob-item>
          <LevelLadder session={session} />
        </div>

        <p className="gm-ob-levelup" aria-live="polite" data-show={levelUp ? '' : undefined}>
          {levelUp ? (
            <>
              <CharacterAvatar character={character} className="kv-avatar--mini" />
              <strong lang="en">Great!</strong> Agora você está nas frases do {levelUp}.
            </>
          ) : null}
        </p>

        {isLoadingQuestion ? (
          <p className="gm-ob-status" aria-live="polite">
            <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden />
            Separando as frases do A1...
          </p>
        ) : unsavedEstimate ? (
          <div className="gm-ob-actions">
            <button type="button" disabled={isSubmitting} className={onboardingPrimaryButton}
              onClick={() => void finalizePlacement(unsavedEstimate.estimate, unsavedEstimate.abandoned)}>
              Tentar salvar o resultado de novo
            </button>
          </div>
        ) : displayItem ? (
          <div className="gm-ob-question" ref={questionArea}>
            <p className="gm-ob-instruction">
              <Languages size={15} strokeWidth={1.75} aria-hidden />
              {displayItem.instruction}
            </p>
            <h2 ref={prompt} tabIndex={-1} data-onboarding-question className={onboardingPlacementPromptClass}>
              {displayItem.prompt}
            </h2>

            <div className="gm-ob-answers" role="group" aria-label={displayItem.instruction}>
              {displayItem.options.map((option, index) => {
                const isSelected = selectedIndex === index
                return (
                  <button
                    key={`${displayItem.cardId}-${index}`}
                    type="button"
                    disabled={loading || isAdvancing || isSubmitting}
                    aria-pressed={isSelected}
                    onClick={() => void handleSelectOption(index)}
                    className={onboardingPlacementOptionClass(isSelected)}
                    data-testid="onboarding-placement-option"
                  >
                    <span className={onboardingPlacementOptionTextClass}>{option}</span>
                  </button>
                )
              })}
            </div>
          </div>
        ) : !error ? (
          <p role="status" className="gm-ob-status">Preparando a próxima frase…</p>
        ) : null}

        {error && (
          <div className="gm-ob-stack">
            <p role="alert" className="gm-alert">{error}</p>
            {!session && (
              <div className="gm-ob-actions">
                <button type="button" onClick={() => void loadFirstQuestion()} className={onboardingPrimaryButton}>Tentar de novo</button>
              </div>
            )}
          </div>
        )}

        {isSubmitting ? (
          <p className="gm-ob-status" aria-live="polite">
            <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden />
            Calculando seu nível...
          </p>
        ) : null}

        <div className="gm-ob-test-foot">
          <button
            type="button"
            disabled={loading || isAdvancing || isSubmitting}
            onClick={onBack}
            className="gm-back"
          >
            <ArrowLeft size={16} aria-hidden />
            Voltar
          </button>
          <button
            type="button"
            disabled={loading || isSubmitting || isAdvancing || !!unsavedEstimate || answeredQuestions === 0}
            onClick={() => void handleAbandonTest()}
            className="gm-link gm-ob-quiet"
            data-testid="onboarding-placement-abandon"
          >
            <Gauge size={15} strokeWidth={1.75} aria-hidden />
            Parar e ver meu resultado
          </button>
        </div>
      </div>
    </OnboardingShell>
  )
}
