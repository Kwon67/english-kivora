'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRight, RotateCcw, TextCursorInput } from 'lucide-react'
import type { Card } from '@/types/database.types'
import AudioButton from '@/components/ui/AudioButton'
import { gradeEnglishAnswer, prepareGrading } from '@/features/cards/lib/meaning/gradeAnswer'
import { markPhrase } from '@/features/game/lib/spokenForm'
import AnswerResult from './AnswerResult'
import './exercise.css'

const CONNECTOR_HINTS = ['however', 'although', 'whereas', 'therefore', 'moreover', 'nevertheless']

interface SentenceBuildModeProps {
  card: Card
  onCorrect: (latencyMs?: number, mode?: 'report' | 'move' | 'both') => void
  onWrong: (latencyMs?: number, mode?: 'report' | 'move' | 'both') => void
}

function normalizeSentence(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function tokenizeSentence(value: string) {
  return value
    .replace(/[.!?]+$/g, '')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean)
}

function shuffleTokens(tokens: string[]) {
  const copy = [...tokens]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]]
  }
  return copy
}

export default function SentenceBuildMode({ card, onCorrect, onWrong }: SentenceBuildModeProps) {
  const targetSentence = card.english_phrase || card.en || ''
  const prompt = card.portuguese_translation || card.pt || 'Monte a frase em inglês.'
  const targetTokens = useMemo(() => tokenizeSentence(targetSentence), [targetSentence])
  const [pool, setPool] = useState(() => shuffleTokens(targetTokens))
  const [built, setBuilt] = useState<string[]>([])
  const [outcome, setOutcome] = useState<'right' | 'other-way' | 'wrong' | null>(null)
  const isValidated = outcome !== null
  const [startTime] = useState(() => Date.now())

  useEffect(() => prepareGrading(targetSentence), [targetSentence])

  const connectorHints = useMemo(
    () => CONNECTOR_HINTS.filter((hint) => targetSentence.toLowerCase().includes(hint)),
    [targetSentence]
  )

  const addToken = useCallback(
    (token: string, index: number) => {
      if (isValidated) return
      setBuilt((current) => [...current, token])
      setPool((current) => current.filter((_, tokenIndex) => tokenIndex !== index))
    },
    [isValidated]
  )

  const removeToken = useCallback(
    (index: number) => {
      if (isValidated) return
      setBuilt((current) => {
        const next = [...current]
        const [token] = next.splice(index, 1)
        setPool((poolTokens) => [...poolTokens, token])
        return next
      })
    },
    [isValidated]
  )

  const reset = useCallback(() => {
    setBuilt([])
    setPool(shuffleTokens(targetTokens))
    setOutcome(null)
  }, [targetTokens])

  const handleCheck = useCallback(() => {
    if (isValidated || built.length !== targetTokens.length) return

    const latencyMs = Date.now() - startTime
    const answer = built.join(' ')
    const inOrder = normalizeSentence(answer) === normalizeSentence(targetSentence)
    // "Today I am tired" e "I am tired today" usam as mesmas palavras e dizem o mesmo.
    const isCorrect = inOrder || gradeEnglishAnswer(answer, targetSentence, prompt).kind === 'exact'
    setOutcome(isCorrect ? (inOrder ? 'right' : 'other-way') : 'wrong')

    if (isCorrect) {
      onCorrect(latencyMs, 'report')
    } else {
      onWrong(latencyMs, 'report')
    }
  }, [built, isValidated, onCorrect, onWrong, prompt, startTime, targetSentence, targetTokens.length])

  const isRight = outcome === 'right' || outcome === 'other-way'
  const otherWay = outcome === 'other-way'

  if (isValidated) {
    return (
      <AnswerResult
        tone="writing"
        right={isRight}
        verdict={isRight ? 'right' : 'almost'}
        title={otherWay ? <>Certo, <em>do seu jeito.</em></> : isRight ? <>Frase <em>certa.</em></> : <>Troque <em>a ordem.</em></>}
        text={targetSentence}
        marks={isRight ? undefined : markPhrase(targetSentence, built.join(' '))}
        meaning={prompt}
        audio={<AudioButton className="speech-player" url={card.audio_url} fallbackText={targetSentence} autoPlay variant="game" />}
        given={isRight && !otherWay ? undefined : built.join(' ')}
        note={otherWay ? 'Nessa ordem o sentido é o mesmo, e conta como acerto. A frase de cima é a da lição.' : isRight ? 'Cada palavra no seu lugar.' : 'O que está marcado estava fora do lugar.'}
        onNext={() => (isRight ? onCorrect : onWrong)(undefined, 'move')}
      />
    )
  }

  return (
    <div className="kx">
      <p className="kx-instruction"><TextCursorInput aria-hidden="true" />Monte a frase em inglês</p>
      <h2 className={`kx-prompt${prompt.length > 34 ? ' kx-prompt--long' : ''}`} lang="pt-BR">{prompt}</h2>
      {connectorHints.length > 0 && <div className="kx-hints" aria-label="Use">{connectorHints.map((hint) => <span key={hint} lang="en">{hint}</span>)}</div>}
      <div className="kx-line">
        {built.length === 0
          ? <p>Toque nas palavras, na ordem da frase.</p>
          : built.map((token, index) => (
            <button key={`${token}-${index}`} type="button" lang="en" onClick={() => removeToken(index)} className="kx-word">{token}</button>
          ))}
      </div>
      <div className="kx-words">
        {pool.map((token, index) => (
          <button key={`${token}-${index}`} type="button" lang="en" onClick={() => addToken(token, index)} className="kx-word">{token}</button>
        ))}
      </div>
      <div className="kx-actions">
        <button type="button" onClick={handleCheck} disabled={built.length !== targetTokens.length} className="kx-go">
          Confirmar <ArrowRight aria-hidden="true" />
        </button>
        <button type="button" onClick={reset} disabled={built.length === 0} className="kx-quiet">
          <RotateCcw size={16} aria-hidden="true" /> Recomeçar
        </button>
      </div>
    </div>
  )
}
