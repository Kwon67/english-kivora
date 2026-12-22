'use client'

import Display from '@/components/ui/Display'
import { guidedStepLabel } from '../lib/reviewRecovery'
import { CELEBRATION_COLORS } from '@/lib/brandColors'
import { burstFollowThrough } from '@/lib/celebrate'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useDrag } from '@use-gesture/react'
import { createReviewSaveQueue } from '../lib/reviewSaveQueue'
import { ArrowRight, RotateCcw, X } from 'lucide-react'
import ReviewRest, { type ReviewRestProps } from '@/features/review/components/ReviewRest'
import ReviewLoadingSkeleton from '@/features/review/components/ReviewLoadingSkeleton'
import { REVIEW_GRADE } from '@/features/review/lib/reviewGrades'
import {
  formatMinutesEstimate,
  scheduleReview,
  toSchedulingState,
} from '@/features/review/lib/learningSteps'
import { getDueCards, refreshReviewQueue, submitCardReview } from '@/app/actions'
import { navBackTransitionTypes, navForwardTransitionTypes } from '@/lib/navigationTransitions'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import ReviewModePractice from '@/features/review/components/ReviewModePractice'
import AudioButton from '@/components/ui/AudioButton'
import { getReviewModeLabel, getReviewTypingDirection, isMatureReviewCard } from '@/features/review/lib/reviewModes'
import {
  allowedGradesAfterPractice,
  isGradeAllowedAfterPractice,
  practiceOutcomeNotice,
  worstPracticeOutcome,
  type PracticeOutcome,
} from '@/features/review/lib/practiceOutcome'
import { getPackReviewLabel } from '@/features/cefr/lib/cefrLevels'
import {
  getReviewSwipeVisual,
  resolveReviewSwipeQuality,
  REVIEW_SWIPE_MIN_DISTANCE,
} from '@/features/review/lib/reviewSwipe'
import { notify } from '@/lib/toast'
import { markHomeNeedsResync } from '@/lib/homeNotices'
import { ANALYTICS_EVENT, trackEvent } from '@/lib/analytics'
import type { Card, GameMode, Pack } from '@/types/database.types'

export interface DueCard {
  id: string
  card_id: string
  pack_id: string
  cards: Card & { audio_url?: string | null }
  packs: Pack
  interval_days: number
  ease_factor: number
  repetitions: number
  learning_step?: number | null
  lapses?: number | null
  total_reviews?: number
  isNew?: boolean
  weakModes?: GameMode[]
  reviewModes?: GameMode[]
  /** Por que a fila escolheu esta frase para hoje. Vem de `cardIntelligence`. */
  selectionReason?: string
  selectionTag?: string
}

interface ReviewStats {
  newCards: number
  learning: number
  review: number
  sessionLimit: number
}

type ReviewLoadStatus = 'ok' | 'timeout' | 'error'

interface ReviewClientProps {
  userId?: string
  initialDueCards: DueCard[]
  initialStats: ReviewStats
  packCardsByPackId: Record<string, Card[]>
  sessionTitle?: string
  disableStoredSessionRestore?: boolean
  initialLoadStatus?: ReviewLoadStatus
  loadErrorMessage?: string
  /** O que mostrar quando não há nenhuma frase para praticar. */
  rest?: ReviewRestProps
}

type ReviewPhase = 'mode' | 'rate'

/**
 * Four grades, matching Anki's Again / Hard / Good / Easy. The old three-button set had no
 * failing grade at all — a card the learner had completely forgotten still advanced — and it
 * mapped "Difícil" onto SM-2's blackout grade. See reviewGrades.ts for the full reasoning.
 */
const qualityButtons = [
  {
    quality: REVIEW_GRADE.AGAIN,
    label: 'Errei',
    shortcut: '1',
  },
  {
    quality: REVIEW_GRADE.HARD,
    label: 'Difícil',
    shortcut: '2',
  },
  {
    quality: REVIEW_GRADE.GOOD,
    label: 'Bom',
    shortcut: '3',
  },
  {
    quality: REVIEW_GRADE.EASY,
    label: 'Fácil',
    shortcut: '4',
  },
] as const

const qualityShortcutMap = new Map<string, number>(
  qualityButtons.map((button) => [button.shortcut, button.quality])
)

function hasActiveTextSelection() {
  if (typeof window === 'undefined') return false
  const selection = window.getSelection()
  return Boolean(selection && selection.toString().trim().length > 0)
}

function isReviewSelectableElement(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(target.closest('[data-review-selectable]'))
}

const REVIEW_SESSION_STORAGE_KEY = 'kivora_review_session'
const REVIEW_SESSION_TTL_MS = 24 * 60 * 60 * 1000

type StoredReviewSession = {
  packId: string
  remainingCardIds: string[]
  answers: Record<string, boolean>
  startedAt: string
  currentModeIndex?: number
  reviewPhase?: ReviewPhase
  /** Veredito da prática do card atual, para a restrição de nota sobreviver a um recarregamento. */
  practiceOutcome?: PracticeOutcome | null
  practiceMode?: GameMode | null
}

function readStoredReviewSession(key: string) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null

    const parsed = JSON.parse(raw) as Partial<StoredReviewSession> & { currentIndex?: number }
    if (typeof parsed.packId !== 'string' || !parsed.packId || typeof parsed.startedAt !== 'string') return null
    if (!parsed.answers || typeof parsed.answers !== 'object' || Array.isArray(parsed.answers) || Object.values(parsed.answers).some(value => typeof value !== 'boolean')) return null
    if (parsed.practiceOutcome != null && !['correct', 'partial', 'wrong', 'unscored'].includes(parsed.practiceOutcome)) return null
    if (parsed.practiceMode != null && !['multiple_choice', 'typing', 'flashcard', 'matching', 'listening', 'speaking'].includes(parsed.practiceMode)) return null

    const remainingCardIds = Array.isArray(parsed.remainingCardIds)
      ? parsed.remainingCardIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
      : []

    if (remainingCardIds.length === 0) {
      return null
    }
    if (!Number.isFinite(new Date(parsed.startedAt).getTime()) || Date.now() < new Date(parsed.startedAt).getTime() || Date.now() - new Date(parsed.startedAt).getTime() > REVIEW_SESSION_TTL_MS) {
      try { localStorage.removeItem(key) } catch { /* Storage is optional. */ }
      return null
    }

    const reviewPhase: ReviewPhase = parsed.reviewPhase === 'rate' ? 'rate' : 'mode'

    return {
      packId: parsed.packId,
      remainingCardIds,
      answers: parsed.answers ?? {},
      startedAt: parsed.startedAt,
      currentModeIndex: typeof parsed.currentModeIndex === 'number' && Number.isInteger(parsed.currentModeIndex) && parsed.currentModeIndex >= 0 ? parsed.currentModeIndex : 0,
      reviewPhase,
      practiceOutcome: parsed.practiceOutcome ?? null,
      practiceMode: parsed.practiceMode ?? null,
    }
  } catch {
    try { localStorage.removeItem(key) } catch { /* Storage is optional. */ }
    return null
  }
}

function persistReviewSession(key: string, session: StoredReviewSession) {
  try { localStorage.setItem(key, JSON.stringify(session)) } catch { /* Storage is optional. */ }
}

function removeReviewSession(key: string) {
  try { localStorage.removeItem(key) } catch { /* Storage is optional. */ }
}

function getCardKey(card: DueCard) {
  return card.card_id || card.id
}

function getCardReviewModes(card: DueCard | undefined): GameMode[] {
  if (!card?.reviewModes) return []
  return card.reviewModes
}

/**
 * Every card starts on 'mode': even one with no quiz mode goes through the flashcard flip
 * (front only, "Mostrar resposta" reveals the answer) before the rating buttons appear.
 */
const INITIAL_REVIEW_PHASE: ReviewPhase = 'mode'

function getCardSessionProgress(
  reviewPhase: ReviewPhase,
  currentModeIndex: number,
  modes: GameMode[]
) {
  if (modes.length === 0) return reviewPhase === 'rate' ? 1 : 0
  if (reviewPhase === 'rate') return 1
  return (currentModeIndex + 1) / (modes.length + 1)
}

function restoreQueueFromStoredSession(cards: DueCard[], storedSession: StoredReviewSession) {
  const cardMap = new Map(cards.map((card) => [getCardKey(card), card]))
  return storedSession.remainingCardIds
    .map((cardId) => cardMap.get(cardId))
    .filter((card): card is DueCard => Boolean(card))
}

function buildReviewStats(cards: DueCard[], sessionLimit: number): ReviewStats {
  return {
    newCards: cards.filter((card) => card.isNew).length,
    learning: cards.filter((card) => !card.isNew && card.repetitions < 2).length,
    review: cards.filter((card) => !card.isNew && card.repetitions >= 2).length,
    sessionLimit,
  }
}

export default function ReviewClient({
  userId,
  initialDueCards,
  initialStats,
  packCardsByPackId: initialPackCardsByPackId,
  sessionTitle = 'Revisão curta',
  disableStoredSessionRestore = false,
  initialLoadStatus = 'ok',
  loadErrorMessage,
  rest,
}: ReviewClientProps) {
  const storageKey = userId && !disableStoredSessionRestore ? `${REVIEW_SESSION_STORAGE_KEY}:${userId}` : null
  const writeStoredReviewSession = useCallback((session: StoredReviewSession) => { if (storageKey) persistReviewSession(storageKey, session) }, [storageKey])
  const clearStoredReviewSession = useCallback(() => { if (storageKey) removeReviewSession(storageKey) }, [storageKey])
  const router = useRouter()
  const [dueCards, setDueCards] = useState<DueCard[]>(initialDueCards)

  const [packCardsByPackId, setPackCardsByPackId] = useState(initialPackCardsByPackId)
  const [reviewPhase, setReviewPhase] = useState<ReviewPhase>(() =>
    INITIAL_REVIEW_PHASE
  )
  const [currentModeIndex, setCurrentModeIndex] = useState(0)
  // O que a prática objetiva disse sobre o card ATUAL. Limita os botões de nota (ver
  // practiceOutcome.ts) e zera a cada card novo.
  const [practiceOutcome, setPracticeOutcome] = useState<PracticeOutcome | null>(null)
  // O modo que produziu o veredito acima. Vai para o servidor como evidência de habilidade
  // (escuta/escrita/fala) — antes a revisão inteira era gravada como 'srs', sem habilidade nenhuma.
  const [practiceMode, setPracticeMode] = useState<GameMode | null>(null)
  const [showAnswer, setShowAnswer] = useState(
    () => INITIAL_REVIEW_PHASE === 'rate'
  )
  const [isLoading, setIsLoading] = useState(false)
  const saves = useRef(createReviewSaveQueue({
    onError: (error) => {
      console.error('Erro ao enviar revisão:', error)
      notify.error('Uma resposta não foi salva. Recarregue para conferir o que ficou guardado.')
    },
  }))
  useEffect(() => {
    // Answers save in the background, so leaving the page asks first while one is still on its way.
    const prevent = (event: BeforeUnloadEvent) => {
      if (!saves.current.pending()) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', prevent)
    return () => window.removeEventListener('beforeunload', prevent)
  }, [])
  const [completedCount, setCompletedCount] = useState(0)
  const [sessionTotal, setSessionTotal] = useState(initialDueCards.length)
  const [comboCount, setComboCount] = useState(0)
  const [maxCombo, setMaxCombo] = useState(0)
  const [stats, setStats] = useState<ReviewStats>(initialStats)
  const [reviewSwipeVisual, setReviewSwipeVisual] = useState<ReturnType<typeof getReviewSwipeVisual>>('neutral')
  const [answers, setAnswers] = useState<Record<string, boolean>>({})
  const [sessionStartedAt, setSessionStartedAt] = useState(() => new Date().toISOString())
  const [pendingStoredSession, setPendingStoredSession] = useState<StoredReviewSession | null>(null)
  const [showExitConfirm, setShowExitConfirm] = useState(false)
  const hasCheckedStoredSessionRef = useRef(false)
  const sessionStartCardsRef = useRef(initialDueCards)
  const swipeStartedOnSelectableRef = useRef(false)
  const swipePeakXRef = useRef(0)
  const submissionLock = useRef(false)

  const activeCard = dueCards[0]
  const activeReviewModes = getCardReviewModes(activeCard)
  const activeReviewMode = activeReviewModes[currentModeIndex] ?? 'flashcard'
  const allowedGrades = allowedGradesAfterPractice(practiceOutcome)
  // Card maduro que chegou à nota sem prática PONTUADA nesta revisão (fora da vez de produção): o
  // cartão vira, como no passo de flashcard. Mostra o português e pede o inglês de memória, com
  // "Mostrar resposta" revelando a frase e o áudio. Antes toda revisão sem prática era
  // reconhecimento — ler o inglês e dizer "lembrei" —, muito mais fácil do que produzir.
  const promptsPortuguese =
    Boolean(activeCard) &&
    (practiceOutcome === null || practiceOutcome === 'unscored') &&
    isMatureReviewCard({
      cardId: activeCard ? getCardKey(activeCard) : '',
      isNew: activeCard?.isNew,
      repetitions: activeCard?.repetitions,
      total_reviews: activeCard?.total_reviews,
    })
  const visibleQualityButtons = qualityButtons.filter((button) => allowedGrades.includes(button.quality))
  const practiceNotice = practiceOutcomeNotice(practiceOutcome)
  const sessionPackId = dueCards[0]?.pack_id || activeCard?.pack_id || ''
  const sessionProgress = sessionTotal > 0
    ? Math.min(
        100,
        Math.round(
          ((completedCount +
            getCardSessionProgress(reviewPhase, currentModeIndex, activeReviewModes)) /
            sessionTotal) *
            100
        )
      )
    : 0
  const activePackName = activeCard?.packs ? getPackReviewLabel(activeCard.packs.level) : 'Pack de revisão'
  const currentStepLabel =
    reviewPhase === 'rate'
      ? 'Avaliar retenção'
      : guidedStepLabel(getReviewModeLabel(activeReviewMode), currentModeIndex, activeReviewModes.length)
  const activePackCards = activeCard
    ? packCardsByPackId[activeCard.pack_id] || [activeCard.cards]
    : []
  const hasSessionProgress =
    completedCount > 0 ||
    Object.keys(answers).length > 0 ||
    currentModeIndex > 0 ||
    reviewPhase === 'rate'

  const exitToHome = useCallback(() => {
    setShowExitConfirm(false)
    router.push('/home', { transitionTypes: navBackTransitionTypes })
  }, [router])

  const requestExit = useCallback(() => {
    if (!hasSessionProgress) {
      exitToHome()
      return
    }

    if (sessionPackId && dueCards.length > 0) {
      writeStoredReviewSession({
        packId: sessionPackId,
        remainingCardIds: dueCards.map(getCardKey),
        answers,
        startedAt: sessionStartedAt,
        currentModeIndex,
        reviewPhase,
        practiceOutcome,
        practiceMode,
      })
    }

    setShowExitConfirm(true)
  }, [
    answers,
    writeStoredReviewSession,
    currentModeIndex,
    dueCards,
    exitToHome,
    hasSessionProgress,
    practiceMode,
    practiceOutcome,
    reviewPhase,
    sessionPackId,
    sessionStartedAt,
  ])

  useEffect(() => {
    if (dueCards.length > 0 || completedCount === 0 ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const duration = 3000
    const animationEnd = Date.now() + duration
    let disposed = false
    let interval = 0

    void import('canvas-confetti').then(({ default: confetti }) => {
      if (disposed) return
      // Follow-through: the marked word of the title bounces and rings spread from it.
      burstFollowThrough({ target: document.querySelector('.gm-guided .gm-display em') })
      interval = window.setInterval(() => {
        const remaining = animationEnd - Date.now()
        if (remaining <= 0) {
          window.clearInterval(interval)
          return
        }
        for (const edge of [0.1, 0.7]) {
          void confetti({
            startVelocity: 30,
            spread: 360,
            ticks: 60,
            zIndex: 0,
            disableForReducedMotion: true,
            colors: CELEBRATION_COLORS,
            particleCount: 50 * (remaining / duration),
            origin: { x: edge + Math.random() * 0.2, y: Math.random() - 0.2 },
          })
        }
      }, 250)
    })

    return () => {
      disposed = true
      window.clearInterval(interval)
    }
  }, [dueCards.length, completedCount])

	  useEffect(() => {
	    if (disableStoredSessionRestore) {
	      clearStoredReviewSession()
	      return
	    }

	    if (hasCheckedStoredSessionRef.current || !sessionPackId || dueCards.length === 0) return

	    const storedSession = storageKey ? readStoredReviewSession(storageKey) : null
	    if (!storedSession) { hasCheckedStoredSessionRef.current = true; return }

	    const restoredQueue = restoreQueueFromStoredSession(dueCards, storedSession)
	    if (restoredQueue.length > 0) {
	      const restorePromptTimer = window.setTimeout(() => { hasCheckedStoredSessionRef.current = true; setPendingStoredSession(storedSession) }, 0)
	      return () => window.clearTimeout(restorePromptTimer)
	    }

	    hasCheckedStoredSessionRef.current = true
	    clearStoredReviewSession()
	  }, [clearStoredReviewSession, storageKey, disableStoredSessionRestore, dueCards, dueCards.length, sessionPackId])

	  function continueStoredSession() {
	    if (!pendingStoredSession) return

	    const restoredQueue = restoreQueueFromStoredSession(dueCards, pendingStoredSession)
	    setDueCards(restoredQueue)
	    setAnswers(pendingStoredSession.answers)
	    setCompletedCount(Object.values(pendingStoredSession.answers).filter(Boolean).length)
	    setSessionTotal((prev) => Math.max(prev, restoredQueue.length + Object.values(pendingStoredSession.answers).filter(Boolean).length))
	    setSessionStartedAt(pendingStoredSession.startedAt)
	    const restoredCard = restoredQueue[0]
	    const restoredModes = getCardReviewModes(restoredCard)
	    const restoredPhase: ReviewPhase =
	      pendingStoredSession.reviewPhase === 'rate' ? 'rate' : 'mode'
	    setCurrentModeIndex(
	      restoredPhase === 'rate' ? 0 : Math.min(pendingStoredSession.currentModeIndex ?? 0, Math.max(restoredModes.length - 1, 0))
	    )
	    setReviewPhase(restoredPhase)
	    setShowAnswer(restoredPhase === 'rate')
	    setPracticeOutcome(pendingStoredSession.practiceOutcome ?? null)
	    setPracticeMode(pendingStoredSession.practiceMode ?? null)
	    setPendingStoredSession(null)
	  }

	  function restartStoredSession() {
	    clearStoredReviewSession()
	    setAnswers({})
	    setCompletedCount(0)
	    setDueCards(sessionStartCardsRef.current)
	    setSessionTotal(sessionStartCardsRef.current.length)
	    setSessionStartedAt(new Date().toISOString())
	    const firstPhase = INITIAL_REVIEW_PHASE
	    setCurrentModeIndex(0)
	    setReviewPhase(firstPhase)
	    setShowAnswer(firstPhase === 'rate')
	    setPracticeOutcome(null)
	    setPracticeMode(null)
	    setPendingStoredSession(null)
	  }

	  const loadDueCards = useCallback(async () => {
    setIsLoading(true)

    try {
      const result = await getDueCards()
	      const cards = result.dueCards as unknown as DueCard[]
	      setDueCards(cards)
	      sessionStartCardsRef.current = cards
	      setPackCardsByPackId((result.packCardsByPackId || {}) as Record<string, Card[]>)
	      setSessionTotal(cards.length)
	      setCompletedCount(0)
	      setAnswers({})
	      setSessionStartedAt(new Date().toISOString())
	      clearStoredReviewSession()
	      const firstPhase = INITIAL_REVIEW_PHASE
	      setCurrentModeIndex(0)
	      setReviewPhase(firstPhase)
	      setShowAnswer(firstPhase === 'rate')
	      setPracticeOutcome(null)
	      setPracticeMode(null)
	      setStats(buildReviewStats(cards, result.sessionLimit || 0))
	      void refreshReviewQueue()
    } catch (error) {
      console.error('Erro ao carregar cards pendentes:', error)
      notify.error('Erro ao carregar dados')
    } finally {
      setIsLoading(false)
    }
  }, [clearStoredReviewSession])

  useEffect(() => {
    if (!hasCheckedStoredSessionRef.current || pendingStoredSession || !hasSessionProgress || !sessionPackId || !dueCards.length) return
    writeStoredReviewSession({ packId: sessionPackId, remainingCardIds: dueCards.map(getCardKey), answers,
      startedAt: sessionStartedAt, currentModeIndex, reviewPhase, practiceOutcome, practiceMode })
  }, [pendingStoredSession, hasSessionProgress, sessionPackId, dueCards, answers, sessionStartedAt, currentModeIndex, reviewPhase, practiceOutcome, practiceMode, writeStoredReviewSession])

  const handleModeComplete = useCallback((outcome: PracticeOutcome, playedMode: GameMode) => {
    // Com mais de um modo por card, vale o pior: um erro na escuta não é apagado por acertar a
    // digitação em seguida. O modo registrado é o que produziu esse pior veredito.
    const worst = worstPracticeOutcome(practiceOutcome, outcome)
    setPracticeOutcome(worst)
    if (worst === outcome) setPracticeMode(playedMode)

    const modes = getCardReviewModes(activeCard)
    if (currentModeIndex + 1 >= modes.length) {
      setReviewPhase('rate')
      setShowAnswer(true)
      return
    }

    setCurrentModeIndex((prev) => prev + 1)
  }, [activeCard, currentModeIndex, practiceOutcome])

  const handleReview = useCallback(
    async (quality: number) => {
      if (!activeCard || submissionLock.current) return
      // Última linha de defesa: teclado e deslize também passam por aqui, e nenhum atalho pode
      // dar "Fácil" a um card que a prática acabou de reprovar.
      if (!isGradeAllowedAfterPractice(quality, practiceOutcome)) return

      submissionLock.current = true
      setIsLoading(true)

      // Combo Logic
      if (quality === 5) {
        setComboCount((prev) => {
          const newCombo = prev + 1
          if (newCombo > maxCombo) setMaxCombo(newCombo)
          return newCombo
        })
      } else {
        setComboCount(0)
      }

      try {
        const cardKey = getCardKey(activeCard)

        // The next card shows at once; the answer is saved in the background, in order.
        const agendado = scheduleReview(quality, toSchedulingState(activeCard))

        void saves.current.enqueue(() => submitCardReview({
          expectedTotalReviews: activeCard.total_reviews || 0,
          cardId: cardKey,
          packId: activeCard.pack_id,
          quality,
          previousInterval: activeCard.isNew ? undefined : activeCard.interval_days,
          previousEaseFactor: activeCard.isNew ? undefined : activeCard.ease_factor,
          previousRepetitions: activeCard.isNew ? undefined : activeCard.repetitions,
          previousTotalReviews: activeCard.isNew ? 0 : activeCard.total_reviews || 0,
          previousLearningStep: activeCard.isNew ? 0 : activeCard.learning_step ?? null,
          previousLapses: activeCard.isNew ? 0 : activeCard.lapses ?? 0,
          streak: quality === 5 ? comboCount + 1 : 0,
          practiceMode: practiceOutcome && practiceOutcome !== 'unscored' ? practiceMode ?? undefined : undefined,
          practiceOutcome: practiceOutcome && practiceOutcome !== 'unscored' ? practiceOutcome : undefined,
        }))

        const nextAnswers = {
          ...answers,
          [cardKey]: quality > 0,
        }
        setAnswers(nextAnswers)

        const updatedDifficultCard: DueCard = {
          ...activeCard,
          isNew: false,
          interval_days: agendado.intervalDays,
          ease_factor: agendado.easeFactor,
          repetitions: 0,
          total_reviews: (activeCard.total_reviews || 0) + 1,
        }

        const nextQueue =
          quality === 0
            ? [...dueCards.slice(1), updatedDifficultCard]
            : dueCards.slice(1)

        setDueCards(nextQueue)

        if (quality > 0) {
          setCompletedCount((prev) => prev + 1)
        }

        if (quality > 0 && nextQueue.length === 0) {
          clearStoredReviewSession()
          try {
            // Última resposta da sessão: aqui a página navega para fora, então esperar evita
            // que a gravação seja cortada no meio pelo unload.
            await saves.current.flush()
            await fetch('/api/streak/update', { method: 'POST' })
          } catch (streakError) {
            console.error('Erro ao sincronizar streak diária:', streakError)
          }
          void refreshReviewQueue()
          const trainedCount = completedCount + 1
          trackEvent(ANALYTICS_EVENT.REVIEW_COMPLETED, {
            cards: trainedCount,
            maxCombo,
            sessionTitle,
          })
          notify.success('Revisão de hoje concluída', {
            description: `${trainedCount} frase${trainedCount === 1 ? '' : 's'} treinada${trainedCount === 1 ? '' : 's'}`,
          })
          markHomeNeedsResync()
          router.push('/home?reviewComplete=true#trilha', { transitionTypes: navBackTransitionTypes })
        } else {
          const nextPhase = INITIAL_REVIEW_PHASE
          if (sessionPackId && nextQueue.length > 0) {
            writeStoredReviewSession({
              packId: sessionPackId,
              remainingCardIds: nextQueue.map(getCardKey),
              answers: nextAnswers,
              startedAt: sessionStartedAt,
              currentModeIndex: 0,
              reviewPhase: nextPhase,
              practiceOutcome: null,
              practiceMode: null,
            })
          }
          setCurrentModeIndex(0)
          setReviewPhase(nextPhase)
          setShowAnswer(nextPhase === 'rate')
          setPracticeOutcome(null)
          setPracticeMode(null)
        }
      } catch (error) {
        console.error('Erro ao enviar revisão:', error)
        notify.error('Resposta não confirmada. Tente novamente ou recarregue para conferir.')
      } finally {
        submissionLock.current = false
        setIsLoading(false)
      }
    },
		    [clearStoredReviewSession, writeStoredReviewSession, activeCard, answers, completedCount, dueCards, router, comboCount, maxCombo, practiceMode, practiceOutcome, sessionPackId, sessionStartedAt, sessionTitle]
		  )

  const handleQualityClick = useCallback(
    (quality: number) => {
      if (hasActiveTextSelection()) {
        window.getSelection()?.removeAllRanges()
        return
      }

      void handleReview(quality)
    },
    [handleReview]
  )

  const bindSwipe = useDrag(
    ({ down, last, movement: [movementX, movementY], event, first, canceled }) => {
      if (canceled || event?.type === 'touchcancel' || event?.type === 'pointercancel') {
        swipeStartedOnSelectableRef.current = false
        swipePeakXRef.current = 0
        setReviewSwipeVisual('neutral')
        return
      }
      if (first) {
        swipeStartedOnSelectableRef.current = isReviewSelectableElement(event?.target ?? null)
        swipePeakXRef.current = 0
      }

      const isHorizontalSwipe =
        Math.abs(movementX) >= REVIEW_SWIPE_MIN_DISTANCE &&
        Math.abs(movementX) > Math.abs(movementY) + 8
      const blockForSelectable = swipeStartedOnSelectableRef.current && !isHorizontalSwipe

      // Com a nota restrita pela prática, o deslize (que mapeia esquerda/centro/direita nas quatro
      // notas) fica desligado: só os botões visíveis valem.
      const swipeDisabledByPractice = visibleQualityButtons.length !== qualityButtons.length

      if (reviewPhase !== 'rate' || !showAnswer || isLoading || blockForSelectable || swipeDisabledByPractice) {
        if (last) {
          swipeStartedOnSelectableRef.current = false
          swipePeakXRef.current = 0
        }
        setReviewSwipeVisual('neutral')
        return
      }

      if (down) {
        swipePeakXRef.current = movementX
      }

      // Only the zone changes the rendered highlight. The exact offset is
      // already stored in a ref for grading when the gesture ends.
      setReviewSwipeVisual(down ? getReviewSwipeVisual(movementX) : 'neutral')

      if (!last) return

      swipeStartedOnSelectableRef.current = false

      if (hasActiveTextSelection()) {
        window.getSelection()?.removeAllRanges()
      }

      const quality = resolveReviewSwipeQuality(swipePeakXRef.current)
      swipePeakXRef.current = 0
      setReviewSwipeVisual('neutral')

      if (quality === null) return

      void handleQualityClick(quality)
    },
    {
      axis: 'x',
      filterTaps: true,
      pointer: { touch: true },
    }
  )

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return
      }

      if (reviewPhase !== 'rate') return

      if (event.code === 'Space') {
        event.preventDefault()
        if (showAnswer) return
        setShowAnswer(true)
        return
      }

      if (!showAnswer || isLoading) return

      const quality = qualityShortcutMap.get(event.key)
      if (quality === undefined) return

      event.preventDefault()
      void handleReview(quality)
    }

    window.addEventListener('keydown', handleShortcut)

    return () => {
      window.removeEventListener('keydown', handleShortcut)
    }
  }, [reviewPhase, showAnswer, isLoading, handleReview])

  const guidedSteps = activeReviewModes.length + 1
  const guidedStep = reviewPhase === 'rate' ? guidedSteps : currentModeIndex + 1

  if (isLoading && dueCards.length === 0) {
    return <ReviewLoadingSkeleton label="Carregando sessão..." />
  }

  if (initialLoadStatus !== 'ok' && dueCards.length === 0 && completedCount === 0) {
    const isTimeout = initialLoadStatus === 'timeout'

    return (
      <div className="gm gm-review gm-guided" data-granola="review">
        <header>
          <p className="gm-eyebrow">Prática guiada</p>
          <Display>{isTimeout ? <>Demorou <em>demais.</em></> : <>Não abriu <em>agora.</em></>}</Display>
          <p className="gm-sub">
            {isTimeout
              ? 'A conexão ou o servidor demorou para responder. Tente novamente em alguns segundos.'
              : loadErrorMessage || 'Ocorreu um erro ao buscar seus cards. Tente novamente.'}
          </p>
          <div className="gm-actions">
            <button type="button" onClick={() => window.location.reload()} className="g-pill">
              Tentar novamente
              <RotateCcw size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => router.push('/home', { transitionTypes: navBackTransitionTypes })}
              className="gm-link"
            >
              Voltar ao início
            </button>
          </div>
        </header>
      </div>
    )
  }

  if (dueCards.length === 0 && completedCount > 0) {
    return (
      <div className="gm gm-review gm-guided" data-granola="review">
        <header>
          <p className="gm-eyebrow">Sessão concluída</p>
          <Display>Revisão <em>concluída.</em></Display>
          <p className="gm-sub">
            Você treinou {completedCount} frase{completedCount === 1 ? '' : 's'}. O restante fica organizado para os próximos dias.
          </p>
          <div className="gm-actions">
            <button
              type="button"
              onClick={() => router.push('/home', { transitionTypes: navBackTransitionTypes })}
              className="g-pill"
            >
              Voltar ao início
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </header>
        <dl className="gm-stats gm-stats--two" aria-label="Resumo da sessão">
          <div><dt>Frases</dt><dd>{completedCount}</dd></div>
          <div><dt>Maior combo</dt><dd>{maxCombo}<small>x</small></dd></div>
        </dl>
      </div>
    )
  }

  if (dueCards.length === 0 && rest) return <ReviewRest {...rest} />

  if (dueCards.length === 0) {
    return (
      <div className="gm gm-review gm-guided" data-testid="review-page" data-granola="review">
        <header>
          <p className="gm-eyebrow">Revisão em dia</p>
          <Display>Tudo <em>em dia.</em></Display>
          <p className="gm-sub">Revisão concluída. Que tal a próxima lição?</p>
          <div className="gm-actions">
            <button
              type="button"
              onClick={() => router.push('/courses#trilha', { transitionTypes: navForwardTransitionTypes })}
              className="g-pill"
            >
              Ver minha trilha
              <ArrowRight size={17} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => loadDueCards()} className="gm-link">
              <RotateCcw size={15} aria-hidden="true" />
              Atualizar
            </button>
          </div>
        </header>
      </div>
    )
  }

  return (
    <div className="gm gm-review gm-guided gm-exercises" data-testid="review-page" data-granola="review">
      <div className="gm-session">
        <div className="gm-session-top">
          <p className="gm-eyebrow">{sessionTitle === 'Revisão curta' ? 'Prática guiada' : sessionTitle}</p>
          <div className="gm-session-tools">
            <span className="gm-session-count" aria-live="polite">
              <strong>{Math.min(completedCount + 1, sessionTotal)}</strong> de {sessionTotal}
            </span>
            <button type="button" onClick={requestExit} className="gm-icon-button" aria-label="Fechar revisão">
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div
          className="gm-meter"
          role="progressbar"
          aria-label="Progresso da sessão"
          aria-valuenow={Math.round(sessionProgress)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span style={{ transform: `scaleX(${Math.max(0, Math.min(1, sessionProgress / 100))})` }} />
        </div>
        <ol className="gm-guided-steps" aria-label={`Etapa ${guidedStep} de ${guidedSteps}: ${currentStepLabel}`}>
          {activeReviewModes.map((mode, index) => (
            <li key={`${mode}-${index}`} data-state={reviewPhase === 'rate' || index < currentModeIndex ? 'done' : index === currentModeIndex ? 'current' : 'next'}>
              {getReviewModeLabel(mode)}
            </li>
          ))}
          <li data-state={reviewPhase === 'rate' ? 'current' : 'next'}>Avaliar</li>
        </ol>
      </div>

      {pendingStoredSession ? (
        <section className="gm-alert gm-guided-resume" aria-label="Sessão em andamento">
          <p>
            Você ainda tem {pendingStoredSession.remainingCardIds.length} frase{pendingStoredSession.remainingCardIds.length === 1 ? '' : 's'} nessa revisão. Continue de onde parou ou reinicie a rodada.
          </p>
          <div className="gm-actions">
            <button type="button" onClick={continueStoredSession} className="g-pill g-pill--small">
              Continuar sessão
            </button>
            <button type="button" onClick={restartStoredSession} className="gm-link">
              Reiniciar
            </button>
          </div>
        </section>
      ) : null}

      <section className="gm-review-exercise gm-guided-stage" aria-label="Exercício de revisão" data-swipe={reviewSwipeVisual}>
        {activeCard.weakModes && activeCard.weakModes.length > 0 ? (
          <p className="gm-tag">Reforço em {activeCard.weakModes.length} {activeCard.weakModes.length === 1 ? 'modo' : 'modos'}</p>
        ) : null}

        {reviewPhase === 'mode' ? (
          <ReviewModePractice
            key={`${getCardKey(activeCard)}-${currentModeIndex}`}
            mode={activeReviewMode}
            card={activeCard.cards}
            packCards={activePackCards}
            typingDirection={getReviewTypingDirection({
              cardId: getCardKey(activeCard),
              isNew: activeCard.isNew,
              repetitions: activeCard.repetitions,
              total_reviews: activeCard.total_reviews,
            })}
            onComplete={handleModeComplete}
          />
        ) : (
          <div
            key={getCardKey(activeCard)}
            {...bindSwipe()}
            className="gm-review-card gm-guided-card"
            style={{ touchAction: 'pan-y' }}
          >
            <div className="gm-review-meta">
              <span className="gm-tag" data-tone={activeCard.isNew ? 'new' : 'review'}>{activePackName}</span>
              {!promptsPortuguese || showAnswer ? (
                <AudioButton
                  url={activeCard.cards.audio_url}
                  fallbackText={activeCard.cards.english_phrase}
                  autoPlay={promptsPortuguese && showAnswer}
                  className="gm-audio"
                />
              ) : null}
            </div>
            <p className="gm-prompt-label">{promptsPortuguese ? 'Como se diz em inglês?' : 'Avaliar retenção'}</p>
            <h2 className="gm-prompt" lang={promptsPortuguese ? 'pt-BR' : 'en'}>
              {promptsPortuguese ? activeCard.cards.portuguese_translation : activeCard.cards.english_phrase}
            </h2>
            <div className="gm-review-answer" aria-live="polite" data-review-selectable={showAnswer ? '' : undefined}>
              {showAnswer ? (
                <p lang={promptsPortuguese ? 'en' : 'pt-BR'}>
                  {promptsPortuguese ? activeCard.cards.english_phrase : activeCard.cards.portuguese_translation}
                </p>
              ) : null}
            </div>
            <p className="gm-review-instruction">
              {showAnswer
                ? practiceNotice || 'Avalie sua lembrança com sinceridade. O intervalo se adapta a você.'
                : 'Tente lembrar antes de revelar. Sem pressa.'}
            </p>
          </div>
        )}

        {reviewPhase === 'rate' ? (
          <div className="gm-review-response">
            {showAnswer ? (
              <>
                <div className="gm-grades" data-count={visibleQualityButtons.length}>
                  {visibleQualityButtons.map((button) => (
                    <button
                      key={button.quality}
                      type="button"
                      onMouseDown={(event) => {
                        if (hasActiveTextSelection()) event.preventDefault()
                      }}
                      onClick={() => handleQualityClick(button.quality)}
                      disabled={isLoading}
                      data-grade={Number(button.shortcut) - 1}
                    >
                      <strong>{button.label}</strong>
                      <span>{formatMinutesEstimate(scheduleReview(button.quality, toSchedulingState(activeCard)).intervalMinutes)}</span>
                      <kbd aria-hidden="true">{button.shortcut}</kbd>
                    </button>
                  ))}
                </div>
                <p className="gm-review-save" role="status">
                  {isLoading
                    ? 'Salvando resposta…'
                    : visibleQualityButtons.length === qualityButtons.length
                      ? 'Deslize para a esquerda se errou, para a direita se foi fácil.'
                      : 'Sua resposta define quando esta frase volta.'}
                </p>
              </>
            ) : (
              <button type="button" onClick={() => setShowAnswer(true)} className="g-pill gm-review-reveal">
                Mostrar resposta
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            )}
          </div>
        ) : null}
      </section>

      <div className="gm-folds">
        {activeCard.selectionReason ? (
          <details className="gm-fold">
            <summary>Por que esta frase?</summary>
            <p className="gm-fold-body">{activeCard.selectionReason}</p>
          </details>
        ) : null}
        <details className="gm-fold">
          <summary>Detalhes da sessão</summary>
          <dl className="gm-fold-body gm-guided-details">
            <div><dt>Etapa</dt><dd>{currentStepLabel}</dd></div>
            <div><dt>Combo</dt><dd>{comboCount}x</dd></div>
            <div><dt>Novas</dt><dd>{stats.newCards}</dd></div>
            <div><dt>Aprendendo</dt><dd>{stats.learning}</dd></div>
            <div><dt>Revisão</dt><dd>{stats.review}</dd></div>
            <div><dt>Atalhos</dt><dd>Espaço revela, 1 a 4 avaliam</dd></div>
          </dl>
        </details>
      </div>

      {showExitConfirm ? (
        <ConfirmDialog
          title="Sair da revisão?"
          description="Sua sessão fica salva por hoje. Quando voltar, você poderá continuar de onde parou."
          confirmLabel="Sair para início"
          cancelLabel="Continuar revisando"
          variant="warning"
          onConfirm={exitToHome}
          onCancel={() => setShowExitConfirm(false)}
        />
      ) : null}
    </div>
  )
}
