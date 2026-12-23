'use client'

import RootState from '@/components/layout/RootState'
import ScoreScene from '@/components/scenes/ScoreScene'
import LessonSong from '@/components/song/LessonSong'
import Display from '@/components/ui/Display'
import type { ReactNode } from 'react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import TransitionSlot from '@/components/motion/TransitionSlot'
import {
  ArrowRight,
  BookOpen,
  CircleCheck,
  Clock3,
  Ear,
  Eye,
  Flame,
  Layers,
  ListChecks,
  Loader2,
  Mic,
  PenLine,
  Puzzle,
  RotateCcw,
  Target,
  X,
  type LucideIcon,
} from 'lucide-react'
import TopicMark from '@/components/ui/TopicMark'
import { startAssignmentTimer, submitGameResult } from '@/app/actions'
import { markHomeNeedsResync } from '@/lib/homeNotices'
import { ANALYTICS_EVENT, trackEvent } from '@/lib/analytics'
import MultipleChoice from '@/features/game/components/MultipleChoice'
import Flashcard from '@/features/game/components/Flashcard'
import MatchingGame from '@/features/game/components/MatchingGame'
import TypingMode from '@/features/game/components/TypingMode'
import ListeningMode from '@/features/game/components/ListeningMode'
import SpeakingMode from '@/features/game/components/SpeakingMode'
import ReadingComprehension from '@/features/game/components/ReadingComprehension'
import SentenceBuildMode from '@/features/game/components/SentenceBuildMode'
import { useSessionForms } from '@/features/cards/lib/meaning/useSessionForms'
import {
  SPEECH_FALLBACK_NOTICES,
  type SpeechUnavailableReason,
  hasSpeechRecognitionSupport,
  resolvePlayableMode,
} from '@/features/game/lib/speechSupport'
import {
  getPackPassageText,
  isGuidedWritingPack,
  isReadingComprehensionPack,
} from '@/features/game/lib/packPedagogy'
import { canSkipIntro, rememberIntro } from '@/features/game/lib/lessonIntro'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/shadcn/dialog'
import { navBackTransitionTypes, navForwardTransitionTypes } from '@/lib/navigationTransitions'
import { feedback } from '@/lib/feedback'
import { placeAtStart } from '@/lib/placeAtStart'
import { useOpenAtTop } from '@/lib/useOpenAtTop'
import { lessonSong } from '@/lib/sound/song'
import { useGameStore } from '@/store/gameStore'
import { useUIStore } from '@/store/uiStore'
import type { GameMode } from '@/types/database.types'

import '@/features/curriculum/components/activity.css'

const gameModeConfig: Record<string, { label: string; note: string }> = {
  multiple_choice: {
    label: 'Múltipla escolha',
    note: 'Leitura rápida, contexto e decisão imediata.',
  },
  flashcard: {
    label: 'Flashcard',
    note: 'Memorização ativa com repetição curta e objetiva.',
  },
  typing: {
    label: 'Digitação',
    note: 'Leia o português e escreva a frase em inglês de memória.',
  },
  matching: {
    label: 'Combinação',
    note: 'Associação visual para ganhar velocidade de recall.',
  },
  listening: {
    label: 'Escuta',
    note: 'Treino auditivo: ouça a frase e escreva em inglês o que ouviu.',
  },
  speaking: {
    label: 'Fala',
    note: 'Treino de pronúncia: ouça e repita a frase.',
  },
}

const FIRST_ROUND_CONFIG = {
  label: 'Primeira rodada',
  note: 'As frases que você acabou de conhecer, cada uma de um jeito diferente.',
}

/** One row per format that is really in the round, in the order the learner tends to meet them. */
const FIRST_ROUND_STEPS: Array<{ mode: GameMode; title: string; meta: string; icon: LucideIcon }> = [
  { mode: 'multiple_choice', title: 'Escolha', meta: 'Toque na tradução certa.', icon: ListChecks },
  { mode: 'listening', title: 'Ouça', meta: 'Escute a frase e escreva em inglês.', icon: Ear },
  { mode: 'typing', title: 'Escreva', meta: 'Conte em português o que ela significa.', icon: PenLine },
  { mode: 'speaking', title: 'Fale', meta: 'Repita a frase em voz alta.', icon: Mic },
  { mode: 'flashcard', title: 'Vire o cartão', meta: 'As frases que você ainda não viu.', icon: Layers },
]

function GameShell({ children, playing = false, wide = false }: { children: ReactNode; playing?: boolean; wide?: boolean }) {
  return (
    <div
      className={`gm gm-play gm-exercises assignment-activity${wide ? ' gm--wide' : ''}`}
      data-granola="play"
      data-phase={playing ? 'playing' : 'screen'}
    >
      {playing && <RootState name="playing" />}
      {children}
    </div>
  )
}

/** Three short steps for the intro, in the learner's words. */
const gameModeSteps: Record<string, Array<{ title: string; meta: string; icon: LucideIcon }>> = {
  multiple_choice: [
    { title: 'Leia a frase', meta: 'Uma frase da lição por vez.', icon: BookOpen },
    { title: 'Escolha a tradução', meta: 'Toque na alternativa e confirme.', icon: ListChecks },
    { title: 'Veja na hora', meta: 'Os erros voltam para o fim da fila.', icon: Eye },
  ],
  flashcard: [
    { title: 'Veja a frase', meta: 'Tente lembrar o sentido antes de virar.', icon: Eye },
    { title: 'Toque para revelar', meta: 'A tradução aparece no mesmo cartão.', icon: Layers },
    { title: 'Diga como foi', meta: 'Arraste ou toque em Acertei ou Errei.', icon: CircleCheck },
  ],
  typing: [
    { title: 'Leia a frase', meta: 'O pedido aparece no topo de cada card.', icon: BookOpen },
    { title: 'Escreva de memória', meta: 'Digite a resposta e confirme.', icon: PenLine },
    { title: 'Compare', meta: 'Você vê a referência logo depois.', icon: CircleCheck },
  ],
  matching: [
    { title: 'Toque num termo', meta: 'Inglês de um lado, português do outro.', icon: Puzzle },
    { title: 'Ache o par', meta: 'Cada par certo sai do quadro.', icon: Target },
    { title: 'Limpe o quadro', meta: 'A lição termina quando todos combinam.', icon: CircleCheck },
  ],
  listening: [
    { title: 'Ouça', meta: 'Pode tocar de novo quantas vezes quiser.', icon: Ear },
    { title: 'Escreva o que ouviu', meta: 'Em inglês, do jeito que entendeu.', icon: PenLine },
    { title: 'Confira', meta: 'A frase certa aparece logo depois.', icon: CircleCheck },
  ],
  speaking: [
    { title: 'Ouça a frase', meta: 'O áudio toca sozinho no começo.', icon: Ear },
    { title: 'Repita em voz alta', meta: 'Toque no microfone e fale.', icon: Mic },
    { title: 'Veja como foi', meta: 'Você confere o que foi entendido.', icon: CircleCheck },
  ],
}

export type AfterLesson = { href: string; label: string }

export default function GameWrapper({
  timerConfig,
  afterLesson: afterLessonNow = null,
}: {
  /** Outra coisa nova pra fazer em seguida. Sem isso, o resultado leva de volta ao início. */
  afterLesson?: AfterLesson | null
  timerConfig: {
    timeLimitMinutes: number | null
    startedAt: string | null
    deadlineAt: string | null
  }
}) {
  const {
    phase,
    cards,
    gameMode: lessonMode,
    modeByCard,
    packName,
    packDescription,
    packCategory,
    assignmentId,
    activeQueue,
    activeStep,
    correct,
    wrong,
    errorLog,
    correctLog,
    latencyLog,
    typingDirection,
    currentStreak,
    maxStreak,
    startGame,
    answerCorrect,
    answerWrong,
    nextStep,
    finishGame,
    resetGame,
  } = useGameStore()
  const router = useRouter()
  // Salvar o resultado redesenha a página por baixo; o botão que a pessoa já está vendo não muda.
  const [afterLesson] = useState(afterLessonNow)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [starting, setStarting] = useState(false)
  const [showExitModal, setShowExitModal] = useState(false)
  const [timerState, setTimerState] = useState(timerConfig)
  const [now, setNow] = useState(() => Date.now())
  const [errorReviewQueue, setErrorReviewQueue] = useState(cards)
  const [errorReviewInitialCount, setErrorReviewInitialCount] = useState(0)
  const [errorReviewRetries, setErrorReviewRetries] = useState(0)
  const [adaptiveMode, setAdaptiveMode] = useState<'flashcard' | 'multiple_choice' | null>(null)
  // Começa otimista e cai para escuta assim que o aparelho prova que não ouve: sem API na
  // montagem, ou microfone negado/ausente no meio da sessão (SpeakingMode avisa).
  const [speechAvailable, setSpeechAvailable] = useState(true)
  const [speechReason, setSpeechReason] = useState<SpeechUnavailableReason>('unsupported')
  // Na primeira rodada quem não pode falar agora troca para escuta e segue; a lição não trava.
  const [choseToListen, setChoseToListen] = useState(false)
  useEffect(() => {
    if (!hasSpeechRecognitionSupport()) setTimeout(() => setSpeechAvailable(false), 0)
  }, [])
  const [adaptiveQueue, setAdaptiveQueue] = useState(cards)
  const [adaptiveInitialCount, setAdaptiveInitialCount] = useState(0)
  const [adaptiveRetries, setAdaptiveRetries] = useState(0)
  const saveResultPromise = useRef<Promise<boolean> | null>(null)

  const currentCard = activeQueue[activeStep]
  const isFirstRound = modeByCard !== null
  const roundModes = useMemo(() => new Set(Object.values(modeByCard ?? {})), [modeByCard])
  // Sem nenhuma frase já vista, a primeira rodada é só de flashcards e se apresenta como tal.
  const isMixedRound = isFirstRound && roundModes.size > 1
  // Na primeira rodada cada frase traz o próprio formato; nas outras, a lição inteira tem um só.
  const gameMode = (currentCard && modeByCard?.[currentCard.id]) || lessonMode
  useSessionForms(activeQueue.slice(activeStep), lessonMode === 'typing' || roundModes.has('typing'))
  const totalAnswered = correct + wrong
  const accuracy = totalAnswered > 0 ? Math.round((correct / totalAnswered) * 100) : 0
  const progress = activeQueue.length > 0 ? ((activeStep + 1) / activeQueue.length) * 100 : 0
  // O modo que de fato roda. Só difere de `gameMode` quando a fala cai para escuta.
  const playedMode = resolvePlayableMode(gameMode, speechAvailable)
  const isSpeechFallback = playedMode !== gameMode
  const modeConfig = isMixedRound && phase !== 'playing'
    ? FIRST_ROUND_CONFIG
    : gameModeConfig[playedMode] || gameModeConfig.multiple_choice
  // A rodada misturada não prova habilidade nenhuma sozinha, então vai para o nível como flashcard.
  const recordedMode = isFirstRound ? 'flashcard' as const : isSpeechFallback && playedMode === 'listening' ? 'listening' as const : undefined
  // A descrição da digitação depende do lado: no primeiro contato com o pack ela é compreensão.
  const modeNote =
    !isMixedRound && playedMode === 'typing' && typingDirection === 'en-to-pt'
      ? 'Veja a frase em inglês e escreva o que ela quer dizer.'
      : modeConfig.note
  const useReadingMode =
    gameMode === 'multiple_choice' &&
    isReadingComprehensionPack(packCategory, packDescription)
  const useGuidedWritingMode =
    gameMode === 'typing' && isGuidedWritingPack(packCategory)
  const passageText = getPackPassageText(packDescription)
  const estimatedMinutes = isMixedRound ? Math.ceil(cards.length * 0.4) :
    gameMode === 'matching' ? Math.max(4, Math.ceil(cards.length * 0.5)) : Math.max(3, Math.ceil(cards.length * 0.35))
  const hasTimer = Boolean(timerState.timeLimitMinutes)
  const timerStarted = Boolean(timerState.startedAt)
  const deadlineMs = timerState.deadlineAt ? new Date(timerState.deadlineAt).getTime() : null
  const remainingMs = deadlineMs ? Math.max(deadlineMs - now, 0) : null
  const timerExpired = deadlineMs ? deadlineMs <= now : false
  const errorReviewCards = useMemo(() => {
    const cardMap = new Map(cards.map((card) => [card.id, card]))
    const seen = new Set<string>()

    return errorLog.flatMap((entry) => {
      if (!entry.cardId || seen.has(entry.cardId)) return []

      const card = cardMap.get(entry.cardId)
      if (!card) return []

      seen.add(entry.cardId)
      return [card]
    })
  }, [cards, errorLog])
  const currentErrorReviewCard = errorReviewQueue[0] || null
  const isErrorReviewActive = errorReviewInitialCount > 0
  const isErrorReviewComplete = isErrorReviewActive && errorReviewQueue.length === 0
  const currentAdaptiveCard = adaptiveQueue[0] || null
  const isAdaptiveActive = adaptiveMode !== null
  const isAdaptiveComplete = isAdaptiveActive && adaptiveQueue.length === 0
  const shouldSuggestAdaptive =
    !isFirstRound && gameMode === 'typing' && errorReviewCards.length > 0 && (accuracy < 70 || wrong >= 2)

  // Quem já conhece o formato cai direto na primeira frase. Antes de pintar a tela, pra apresentação não piscar.
  const introVariant = useReadingMode ? 'reading' as const : useGuidedWritingMode ? 'guided-writing' as const : null
  const skipIntro = useRef(true)
  useLayoutEffect(() => {
    if (!skipIntro.current) return
    skipIntro.current = false
    if (phase !== 'intro' || !canSkipIntro({ mode: lessonMode, variant: introVariant, firstRound: isFirstRound, hasTimer })) return
    trackEvent(ANALYTICS_EVENT.SESSION_STARTED, { mode: lessonMode, cards: cards.length })
    startGame()
  }, [phase, lessonMode, introVariant, isFirstRound, hasTimer, cards.length, startGame])

  const setZenMode = useUIStore((state) => state.setZenMode)

  useEffect(() => {
    setZenMode(true)
    return () => setZenMode(false)
  }, [setZenMode])

  // O próximo item começa pelo começo. Conferir a resposta não mexe na página.
  useEffect(() => {
    placeAtStart(document.querySelector(".gm-play[data-phase='playing']"))
  }, [activeStep, currentCard?.id])

  useEffect(() => {
    setTimeout(() => setTimerState(timerConfig), 0)
  }, [timerConfig])

  useEffect(() => {
    if (!hasTimer || !timerStarted) return

    const interval = window.setInterval(() => {
      setNow(Date.now())
    }, 1000)

    return () => window.clearInterval(interval)
  }, [hasTimer, timerStarted])

  // Cada acerto toca a próxima nota da mesma melodia, também depois de sair no meio e voltar.
  useEffect(() => { feedback.tune(correct) }, [correct])
  const song = useMemo(
    () => lessonSong({ correctIds: correctLog, missedIds: errorLog.map((entry) => entry.cardId), correct }),
    [correctLog, errorLog, correct],
  )
  // Os dois reforços do fim fecham com o motivo do Kivora, na palavra marcada do título.
  const extraRoundDone = isErrorReviewComplete || isAdaptiveComplete
  useOpenAtTop(phase !== 'result' ? null : extraRoundDone ? 'extra' : isAdaptiveActive || isErrorReviewActive ? null : 'result')
  useEffect(() => {
    if (!extraRoundDone) return
    const timer = window.setTimeout(() => feedback.finale(document.querySelector('.gm-play .gm-display em')), 450)
    return () => window.clearTimeout(timer)
  }, [extraRoundDone])

  function formatRemaining(ms: number) {
    const totalSeconds = Math.ceil(ms / 1000)
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }

  function handleCorrect(latencyMs?: number) {
    answerCorrect(currentCard?.id, latencyMs)
    nextStep()
  }

  /**
   * Na fala, na escrita e na escuta o resultado fica na tela até a pessoa seguir: contar o ponto e avançar são dois
   * momentos. Por isso a chave desses exercícios não leva o placar, que muda já na resposta e apagava o resultado.
   */
  function handleAnswered(latencyMs?: number, mode: 'report' | 'move' | 'both' = 'both') {
    if (mode !== 'move') answerCorrect(currentCard?.id, latencyMs)
    if (mode !== 'report') nextStep()
  }

  function handleWrong(latencyMs?: number, mode: 'report' | 'move' | 'both' = 'both') {
    answerWrong(currentCard?.id, latencyMs, mode)
  }

  function startErrorReview() {
    if (errorReviewCards.length === 0) return

    setErrorReviewQueue(errorReviewCards)
    setErrorReviewInitialCount(errorReviewCards.length)
    setErrorReviewRetries(0)
  }

  function closeErrorReview() {
    setErrorReviewInitialCount(0)
    setErrorReviewRetries(0)
  }

  function handleErrorReviewCorrect() {
    setErrorReviewQueue((queue) => queue.slice(1))
  }

  function handleErrorReviewWrong() {
    setErrorReviewRetries((value) => value + 1)
    setErrorReviewQueue((queue) => {
      if (queue.length <= 1) return queue
      return [...queue.slice(1), queue[0]]
    })
  }

  function startAdaptivePractice(mode: 'flashcard' | 'multiple_choice') {
    if (errorReviewCards.length === 0) return

    setAdaptiveMode(mode)
    setAdaptiveQueue(errorReviewCards)
    setAdaptiveInitialCount(errorReviewCards.length)
    setAdaptiveRetries(0)
  }

  function closeAdaptivePractice() {
    setAdaptiveMode(null)
    setAdaptiveInitialCount(0)
    setAdaptiveRetries(0)
  }

  function handleAdaptiveCorrect() {
    setAdaptiveQueue((queue) => queue.slice(1))
  }

  function handleAdaptiveWrong() {
    setAdaptiveRetries((value) => value + 1)
    setAdaptiveQueue((queue) => {
      if (queue.length <= 1) return queue
      return [...queue.slice(1), queue[0]]
    })
  }

  // Keep the result in the persisted store until the server confirms it.
  const hasSavedResult = useRef(false)
  const saveInFlight = useRef(false)
  const persistResult = useCallback(async () => {
    if (saveInFlight.current) return saveResultPromise.current ?? false
    saveInFlight.current = true; setSaving(true); setSaveError('')
    const submissionId = useGameStore.getState().resultSubmissionId
    const promise = submitGameResult({
      ...(submissionId ? { clientSessionId: submissionId } : {}),
      packId: currentCard?.pack_id || cards[0]?.pack_id || '', assignmentId: assignmentId || '',
      correct, wrong, streakMax: maxStreak, status: 'completed', errorLog, correctCardIds: correctLog, latencyLog,
      playedMode: recordedMode,
    }).then(() => { hasSavedResult.current = true; return true })
      .catch(() => { setSaveError('Resultado ainda não confirmado. Seu resultado continua nesta tela. Tente salvar novamente.'); return false })
      .finally(() => { saveInFlight.current = false; setSaving(false) })
    saveResultPromise.current = promise
    return promise
  }, [currentCard?.pack_id, cards, assignmentId, correct, wrong, maxStreak, errorLog, correctLog, latencyLog, recordedMode])
  const attemptedAutoSave = useRef(false)
  useEffect(() => {
    if (phase !== 'result' || attemptedAutoSave.current) return
    attemptedAutoSave.current = true
    trackEvent(ANALYTICS_EVENT.SESSION_COMPLETED, { mode: gameMode, cards: cards.length, accuracy, maxStreak })
    void persistResult()
  }, [phase, gameMode, cards.length, accuracy, maxStreak, persistResult])

  async function handleFinish(next?: string) {
    const confirmed = hasSavedResult.current || await persistResult()
    if (!confirmed) return
    resetGame()
    markHomeNeedsResync()
    if (next) { router.push(next, { transitionTypes: navForwardTransitionTypes }); return }
    router.push('/home?sessionComplete=true#trilha', { transitionTypes: navBackTransitionTypes })
  }

  const exitButton = useRef<HTMLButtonElement>(null)
  const keepPlayingButton = useRef<HTMLButtonElement>(null)
  const resultHeading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (phase === 'result' && !isAdaptiveActive && !isErrorReviewActive) resultHeading.current?.focus({ preventScroll: true })
  }, [phase, isAdaptiveActive, isErrorReviewActive])

  function handleExit() {
    setShowExitModal(true)
  }

  async function confirmExit() {
    setShowExitModal(false)
    setSaving(true)
    try {
      await submitGameResult({
        packId: currentCard?.pack_id || cards[0]?.pack_id || '',
        assignmentId: assignmentId || '',
        correct,
        wrong,
        streakMax: maxStreak,
        status: 'incomplete',
        errorLog,
        correctCardIds: correctLog,
        latencyLog,
        playedMode: recordedMode,
      })
    } catch (error) {
      console.error('Erro ao salvar resultado na saída:', error)
    } finally {
      setSaving(false)
    }
    // We intentionally DO NOT call resetGame() here so that local progress is preserved
    // and the user can resume exactly where they left off.
    router.push('/home', { transitionTypes: navBackTransitionTypes })
  }

  const steps = isMixedRound ? FIRST_ROUND_STEPS.filter(step => roundModes.has(step.mode)) : gameModeSteps[playedMode] || gameModeSteps.multiple_choice
  const total = activeQueue.length
  const position = Math.min(activeStep + 1, total)

  if (phase === 'intro') {
    return (
      <GameShell>
        <header>
          <p className="gm-eyebrow">{modeConfig.label} · Lição</p>
          <Display className="gm-display--md" id="practice-intro-title">{packName}</Display>
          <p className="gm-sub">{modeNote}</p>
          <div className="gm-actions">
            <button
              type="button"
              onClick={async () => {
                setStarting(true)
                try {
                  trackEvent(ANALYTICS_EVENT.SESSION_STARTED, { mode: gameMode, cards: cards.length })
                  if (!isFirstRound) rememberIntro({ mode: lessonMode, variant: introVariant })
                  startGame()
                  if (hasTimer) {
                    const result = await startAssignmentTimer(assignmentId)
                    setTimerState({
                      timeLimitMinutes: result.timeLimitMinutes,
                      startedAt: result.startedAt,
                      deadlineAt: result.deadlineAt,
                    })
                    setNow(Date.now())
                  }
                } catch (error) {
                  console.error('Erro ao iniciar cronômetro:', error)
                } finally {
                  setStarting(false)
                }
              }}
              disabled={starting}
              data-testid="game-start-button"
              className="g-pill"
            >
              {starting ? (
                <>
                  <Loader2 size={17} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  Carregando
                </>
              ) : (
                <>
                  Começar prática
                  <ArrowRight size={17} aria-hidden="true" />
                </>
              )}
            </button>
            <Link href="/courses#trilha" transitionTypes={navBackTransitionTypes} className="gm-link">
              Voltar para a trilha
            </Link>
          </div>
          {hasTimer && timerStarted ? (
            <p className="gm-play-timer" role="status" data-expired={timerExpired}>
              <Clock3 size={15} aria-hidden="true" />
              {timerExpired ? 'Tempo encerrado' : `Cronômetro ativo: ${formatRemaining(remainingMs || 0)}`}
            </p>
          ) : null}
        </header>

        <dl className="gm-stats" aria-label="Resumo da lição">
          <div><dt>Cards</dt><dd>{cards.length}</dd></div>
          <div><dt>Duração</dt><dd>{estimatedMinutes}<small>min</small></dd></div>
          <div><dt>{hasTimer ? 'Tempo limite' : 'Formato'}</dt><dd className="gm-play-format">{hasTimer ? <>{timerState.timeLimitMinutes}<small>min</small></> : isMixedRound ? 'Misturado' : modeConfig.label}</dd></div>
        </dl>

        <section aria-labelledby="practice-how">
          <div className="gm-section-head">
            <h2 id="practice-how">Como <em>funciona.</em></h2>
          </div>
          <ol className="gm-rows">
            {steps.map(step => (
              <li key={step.title} className="gm-row gm-row--static">
                <TopicMark icon={step.icon} />
                <span className="gm-row-copy">
                  <span className="gm-row-title">{step.title}</span>
                  <span className="gm-row-meta">{step.meta}</span>
                </span>
                <span />
              </li>
            ))}
          </ol>
        </section>
      </GameShell>
    )
  }

  if (phase === 'result' && isAdaptiveActive) {
    const modeName = adaptiveMode === 'flashcard' ? 'Flashcard' : 'Múltipla escolha'
    return (
      <GameShell>
        {!isAdaptiveComplete && currentAdaptiveCard && adaptiveMode ? (
          <>
            <header className="gm-play-side">
              <div>
                <p className="gm-eyebrow">Reforço adaptativo</p>
                <h1 className="gm-h2">Reforço para <em>voltar à digitação.</em></h1>
                <p className="gm-note">Pratique em {adaptiveMode === 'flashcard' ? 'flashcards' : 'múltipla escolha'} antes de retomar a escrita.</p>
              </div>
              <button type="button" onClick={closeAdaptivePractice} className="gm-link">Voltar ao resumo</button>
            </header>
            <dl className="gm-stats gm-play-mini" aria-label="Andamento do reforço">
              <div><dt>Modo</dt><dd className="gm-play-format">{modeName}</dd></div>
              <div><dt>Restantes</dt><dd>{adaptiveQueue.length}</dd></div>
              <div><dt>Repetições</dt><dd>{adaptiveRetries}</dd></div>
            </dl>
            <div className="gm-play-stage">
              {adaptiveMode === 'flashcard' ? (
                <Flashcard
                  key={`adaptive-flashcard-${currentAdaptiveCard.id}-${adaptiveQueue.length}-${adaptiveRetries}`}
                  card={currentAdaptiveCard}
                  onCorrect={handleAdaptiveCorrect}
                  onWrong={handleAdaptiveWrong}
                />
              ) : (
                <MultipleChoice
                  variant="assignment"
                  key={`adaptive-mc-${currentAdaptiveCard.id}-${adaptiveQueue.length}-${adaptiveRetries}`}
                  card={currentAdaptiveCard}
                  allCards={cards}
                  onCorrect={() => {
                    setTimeout(handleAdaptiveCorrect, 800)
                  }}
                  onWrong={() => {
                    setTimeout(handleAdaptiveWrong, 1200)
                  }}
                />
              )}
            </div>
          </>
        ) : (
          <header>
            <p className="gm-eyebrow">Reforço concluído</p>
            <Display className="gm-display--md">Reforço <em>feito.</em></Display>
            <p className="gm-sub">
              Você fez uma rodada curta de {adaptiveMode === 'flashcard' ? 'flashcards' : 'múltipla escolha'} com {adaptiveInitialCount} {adaptiveInitialCount === 1 ? 'card' : 'cards'} mais sensíveis desta sessão.
            </p>
            <div className="gm-actions">
              <button type="button" onClick={closeAdaptivePractice} className="g-pill">
                Voltar ao resultado
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
          </header>
        )}
      </GameShell>
    )
  }

  if (phase === 'result' && isErrorReviewActive) {
    return (
      <GameShell>
        {!isErrorReviewComplete && currentErrorReviewCard ? (
          <>
            <header className="gm-play-side">
              <div>
                <p className="gm-eyebrow">Revisão de erros</p>
                <h1 className="gm-h2">Revise as <em>respostas incorretas.</em></h1>
                <p className="gm-note">As respostas incorretas voltam para o fim da fila.</p>
              </div>
              <button type="button" onClick={closeErrorReview} className="gm-link">Voltar ao resumo</button>
            </header>
            <dl className="gm-stats gm-play-mini" aria-label="Andamento da revisão">
              <div><dt>Restantes</dt><dd>{errorReviewQueue.length}</dd></div>
              <div><dt>Corrigidos</dt><dd>{errorReviewInitialCount - errorReviewQueue.length}</dd></div>
              <div><dt>Repetições</dt><dd>{errorReviewRetries}</dd></div>
            </dl>
            <div className="gm-play-stage">
              <Flashcard
                key={`error-review-${currentErrorReviewCard.id}-${errorReviewQueue.length}-${errorReviewRetries}`}
                card={currentErrorReviewCard}
                onCorrect={handleErrorReviewCorrect}
                onWrong={handleErrorReviewWrong}
              />
            </div>
          </>
        ) : (
          <header>
            <p className="gm-eyebrow">Revisão de erros concluída</p>
            <Display className="gm-display--md">Erros <em>revisados.</em></Display>
            <p className="gm-sub">
              Você revisou {errorReviewInitialCount} {errorReviewInitialCount === 1 ? 'card' : 'cards'} com erro e precisou de {errorReviewRetries} {errorReviewRetries === 1 ? 'repetição' : 'repetições'} adicionais.
            </p>
            <div className="gm-actions">
              <button type="button" onClick={closeErrorReview} className="g-pill">
                Voltar ao resultado
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
          </header>
        )}
      </GameShell>
    )
  }

  if (phase === 'result') {
    return (
      <GameShell>
        <LessonSong steps={song} />
        <header aria-busy={saving}>
          <p className="gm-eyebrow">{saving ? 'Salvando resultado' : saveError ? 'Resultado pendente' : 'Rodada concluída'} · {packName}</p>
          <Display className="gm-display--md" ref={resultHeading} tabIndex={-1}>
            {accuracy >= 80 ? <>Muito <em>bem.</em></> : accuracy >= 60 ? <>Bom <em>caminho.</em></> : <>Rodada <em>concluída.</em></>}
          </Display>
          <p className="gm-sub">
            {accuracy >= 80
              ? 'Você respondeu com consistência.'
              : accuracy >= 60
                ? 'Confira o resultado para escolher o que revisar.'
                : 'Revise os erros e tente aplicar as frases em outro contexto.'}
          </p>
          {saveError ? <p role="alert" className="gm-alert">{saveError}</p> : null}
          <div className="gm-actions">
            <button
              type="button"
              onClick={() => void handleFinish(saveError ? undefined : afterLesson?.href)}
              disabled={saving}
              data-testid={afterLesson && !saveError ? 'game-next-button' : 'game-finish-button'}
              className="g-pill touch-manipulation"
            >
              {saving ? (
                <>
                  <Loader2 size={17} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  Salvando
                </>
              ) : (
                <>
                  {saveError ? 'Tentar salvar novamente' : afterLesson?.label ?? 'Voltar ao início'}
                  <ArrowRight size={17} aria-hidden="true" />
                </>
              )}
            </button>
            {errorReviewCards.length > 0 ? (
              <button type="button" onClick={startErrorReview} className="g-pill g-pill--ghost touch-manipulation">
                <RotateCcw size={16} aria-hidden="true" />
                Revisar erros ({errorReviewCards.length})
              </button>
            ) : null}
            {afterLesson && !saveError ? (
              <button type="button" onClick={() => void handleFinish()} disabled={saving} data-testid="game-finish-button" className="gm-link touch-manipulation">Voltar ao início</button>
            ) : null}
          </div>
        </header>

        <ScoreScene
          value={accuracy}
          title="Precisão da rodada"
          note={`${correct} ${correct === 1 ? 'acerto' : 'acertos'} em ${correct + wrong} ${correct + wrong === 1 ? 'resposta' : 'respostas'}.`}
          celebrate={accuracy >= 80}
          facts={[
            { label: 'Acertos', value: correct },
            { label: 'Erros', value: wrong },
            { label: 'Melhor sequência', value: maxStreak },
          ]}
        />

        {shouldSuggestAdaptive ? (
          <section aria-labelledby="practice-boost">
            <div className="gm-section-head">
              <h2 id="practice-boost">Reforce <em>antes de voltar.</em></h2>
            </div>
            <ol className="gm-rows">
              <li className="gm-row">
                <span className="gm-row-index"><Layers size={15} aria-hidden="true" /></span>
                <span className="gm-row-copy">
                  <button type="button" onClick={() => startAdaptivePractice('flashcard')} className="gm-row-cover gm-row-title">
                    Reforçar com flashcards
                  </button>
                  <span className="gm-row-meta">Os {errorReviewCards.length} cards que você errou, um de cada vez.</span>
                </span>
                <ArrowRight size={17} className="gm-row-arrow" aria-hidden="true" />
              </li>
              <li className="gm-row">
                <span className="gm-row-index"><Target size={15} aria-hidden="true" /></span>
                <span className="gm-row-copy">
                  <button type="button" onClick={() => startAdaptivePractice('multiple_choice')} className="gm-row-cover gm-row-title">
                    Reforçar com múltipla escolha
                  </button>
                  <span className="gm-row-meta">Escolha a tradução certa dos mesmos cards.</span>
                </span>
                <ArrowRight size={17} className="gm-row-arrow" aria-hidden="true" />
              </li>
            </ol>
          </section>
        ) : null}
      </GameShell>
    )
  }

  return (
    <GameShell playing wide={gameMode === 'matching'}>
      <header className="gm-play-bar">
        <button
          type="button"
          aria-label="Sair da lição"
          onClick={handleExit}
          ref={exitButton}
          className="gm-icon-button gm-play-exit"
          title="Sair da lição"
        >
          <X size={18} strokeWidth={1.5} aria-hidden="true" />
        </button>
        <div className="gm-play-title">
          <p>{modeConfig.label}</p>
          <h1>{packName}</h1>
        </div>
        <p className="gm-quiz-count">
          <span className="sr-only">Item {position} de {total}</span>
          <span aria-hidden="true"><strong>{position}</strong> de {total}</span>
        </p>
        <div
          className="gm-quiz-track"
          role="progressbar"
          aria-label="Progresso da lição"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <span style={{ transform: `scaleX(${progress / 100})` }} />
        </div>
        <dl className="gm-play-metrics">
          <div>
            <dt>Precisão</dt>
            <dd>{accuracy}%</dd>
          </div>
          <div>
            <dt>Sequência</dt>
            <dd className="gm-play-streak" data-hot={currentStreak >= 3}>
              <Flame size={14} strokeWidth={1.75} aria-hidden="true" />
              <span key={currentStreak}>{currentStreak}</span>
            </dd>
          </div>
          {hasTimer && timerStarted ? (
            <div>
              <dt>Tempo</dt>
              <dd className="gm-play-clock" data-expired={timerExpired}>
                <Clock3 size={14} strokeWidth={1.75} aria-hidden="true" />
                {timerExpired ? 'Encerrado' : formatRemaining(remainingMs || 0)}
              </dd>
            </div>
          ) : null}
        </dl>
      </header>

      <div className="gm-play-stage activity-exercise">
        <TransitionSlot duration={0.16} enterY={4} ease="expo.out" animateFirst={false}>
          {currentCard && gameMode === 'multiple_choice' && useReadingMode && (
            <div key={`reading-${currentCard.id}-${activeStep}-${correct + wrong}`}>
              <ReadingComprehension
                card={currentCard}
                allCards={cards}
                passageText={passageText}
                onCorrect={() => {
                  setTimeout(handleCorrect, 800)
                }}
                onWrong={() => {
                  setTimeout(handleWrong, 1200)
                }}
              />
            </div>
          )}

          {currentCard && gameMode === 'multiple_choice' && !useReadingMode && (
            <div key={`multiple-choice-${currentCard.id}-${activeStep}-${correct + wrong}`}>
              <MultipleChoice
                variant="assignment"
                card={currentCard}
                allCards={cards}
                onCorrect={() => {
                  setTimeout(handleCorrect, 800)
                }}
                onWrong={() => {
                  setTimeout(handleWrong, 1200)
                }}
              />
            </div>
          )}

          {currentCard && gameMode === 'flashcard' && (
            <div key={`flashcard-${currentCard.id}-${activeStep}-${correct + wrong}`}>
              <Flashcard card={currentCard} onCorrect={handleCorrect} onWrong={handleWrong} />
            </div>
          )}

          {currentCard && gameMode === 'typing' && useGuidedWritingMode && (
            <div key={`sentence-build-${currentCard.id}-${activeStep}-${activeQueue.length}`}>
              <SentenceBuildMode card={currentCard} onCorrect={handleAnswered} onWrong={handleWrong} />
            </div>
          )}

          {currentCard && gameMode === 'typing' && !useGuidedWritingMode && (
            <div key={`typing-${currentCard.id}-${activeStep}-${activeQueue.length}`}>
              <TypingMode
                card={currentCard}
                direction={typingDirection}
                onCorrect={handleAnswered}
                onWrong={handleWrong}
              />
            </div>
          )}

          {currentCard && playedMode === 'listening' && (
            <div key={`listening-${currentCard.id}-${activeStep}-${activeQueue.length}`}>
              {isSpeechFallback ? <p className="gm-note gm-play-fallback">{choseToListen ? 'Sem problema: ouça e digite a frase.' : SPEECH_FALLBACK_NOTICES[speechReason]}</p> : null}
              <ListeningMode card={currentCard} onCorrect={handleAnswered} onWrong={handleWrong} />
            </div>
          )}

          {currentCard && playedMode === 'speaking' && (
            <div key={`speaking-${currentCard.id}-${activeStep}-${activeQueue.length}`}>
              <SpeakingMode
                card={currentCard}
                onCorrect={handleAnswered}
                onWrong={handleWrong}
                onSkip={nextStep}
                onSpeechUnavailable={(reason) => { setSpeechReason(reason); setSpeechAvailable(false) }}
              />
              {isFirstRound ? (
                <div className="gm-actions">
                  <button type="button" className="gm-link" onClick={() => { setChoseToListen(true); setSpeechAvailable(false) }}>Não posso falar agora</button>
                </div>
              ) : null}
            </div>
          )}

          {gameMode === 'matching' && cards.length > 0 && (
            <div key={`matching-${assignmentId}`}>
              <MatchingGame
                cards={cards}
                onCorrect={answerCorrect}
                onWrong={() => answerWrong(currentCard?.id)}
                onFinish={finishGame}
              />
            </div>
          )}
        </TransitionSlot>
      </div>

      <Dialog open={showExitModal} onOpenChange={(next) => { if (!next) setShowExitModal(false) }}>
        <DialogContent
          showCloseButton={false}
          className="gm-dialog gap-0 sm:max-w-md"
          data-granola="dialog"
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            keepPlayingButton.current?.focus()
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            exitButton.current?.focus()
          }}
        >
          <DialogTitle className="gm-dialog-title">Sair da <em>lição?</em></DialogTitle>
          <DialogDescription className="gm-dialog-copy">
            Vamos guardar seus acertos e erros. A lição ficará incompleta até você retomá-la.
          </DialogDescription>
          <dl className="gm-stats gm-dialog-stats">
            <div><dt>Acertos</dt><dd>{correct}</dd></div>
            <div><dt>Erros</dt><dd>{wrong}</dd></div>
          </dl>
          <div className="gm-dialog-actions">
            <button
              type="button"
              onClick={() => setShowExitModal(false)}
              ref={keepPlayingButton}
              className="g-pill"
            >
              Continuar lição
            </button>
            <button type="button" onClick={confirmExit} disabled={saving} className="g-pill g-pill--ghost">
              {saving ? (
                <>
                  <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  Salvando
                </>
              ) : (
                'Sair e salvar progresso'
              )}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </GameShell>
  )
}
