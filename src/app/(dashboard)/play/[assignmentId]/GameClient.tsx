'use client'

import { wordId } from '@/features/words/wordId'
import { useEffect, useRef } from 'react'
import GameWrapper, { type AfterLesson } from '@/features/game/components/GameWrapper'
import { useGameStore } from '@/store/gameStore'
import type { Card, GameMode } from '@/types/database.types'
import type { TypingDirection } from '@/features/game/components/TypingMode'
import ClientLoading from '@/components/loading/ClientLoading'

interface GameClientProps {
  cards: Card[]
  gameMode: GameMode
  /** Formato de cada frase na primeira rodada. Null = um formato só, o da lição. */
  modeByCard?: Record<string, GameMode> | null
  assignmentId: string
  packName: string
  packDescription?: string
  packCategory?: string | null
  typingDirection?: TypingDirection
  /** O que vem depois do resultado, além de voltar ao início. */
  afterLesson?: AfterLesson | null
  timerConfig: {
    timeLimitMinutes: number | null
    startedAt: string | null
    deadlineAt: string | null
  }
}

export default function GameClient({
  cards,
  gameMode,
  modeByCard = null,
  assignmentId,
  packName,
  packDescription = '',
  packCategory = null,
  typingDirection = 'pt-to-en',
  afterLesson = null,
  timerConfig,
}: GameClientProps) {
  const setConfig = useGameStore((state) => state.setConfig)
  const hasHydrated = useGameStore((state) => state.hasHydrated)
  const storeAssignmentId = useGameStore((state) => state.assignmentId)
  const storeCardsCount = useGameStore((state) => state.cards.length)
  const initializedAssignmentRef = useRef<string | null>(null)
  const initializationKey = `${assignmentId}:${gameMode}`

  useEffect(() => {
    if (!hasHydrated) return

    // If we're already on this assignment and mode, don't reset.
    // This allows resuming after F5.
    // An untouched intro is not progress: it takes the fresh configuration.
    const stored = useGameStore.getState()
    const untouched = stored.phase === 'intro' && JSON.stringify(stored.modeByCard) !== JSON.stringify(modeByCard)
    if (storeAssignmentId === assignmentId && stored.gameMode === gameMode && !untouched) {
      if (!useGameStore.getState().resultSubmissionId) useGameStore.setState({ resultSubmissionId: wordId() })
      return
    }

    if (initializedAssignmentRef.current === initializationKey) return

    initializedAssignmentRef.current = initializationKey
    setConfig({
      // The server supplies the teaching sequence. Choices and SRS reviews still randomize independently.
      cards,
      gameMode,
      modeByCard,
      assignmentId,
      packName,
      packDescription,
      packCategory,
      typingDirection,
    })
  }, [assignmentId, cards, gameMode, hasHydrated, initializationKey, modeByCard, packCategory, packDescription, packName, setConfig, storeAssignmentId, typingDirection])

  const ready = hasHydrated && storeAssignmentId === assignmentId && storeCardsCount > 0

  if (!ready) {
    return (
      <ClientLoading label="Preparando sua prática" />
    )
  }

  return <GameWrapper key={initializationKey} timerConfig={timerConfig} afterLesson={afterLesson} />
}
