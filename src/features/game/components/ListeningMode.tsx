'use client'

import { CELEBRATION_COLORS } from '@/lib/brandColors'
import { burstFollowThrough } from '@/lib/celebrate'
import { useState, useCallback, useEffect, useId } from 'react'
import { ArrowRight, Headphones } from 'lucide-react'
import type { Card } from '@/types/database.types'
import AudioButton from '@/components/ui/AudioButton'
import { evaluateSpeakingAnswer, isPerfectSpeakingPhrase } from '@/features/game/lib/speakingListening'
import { feedback } from '@/lib/feedback'
import { judgeSpoken, type SpokenResult } from '@/features/game/lib/spokenForm'
import AnswerResult from './AnswerResult'
import './exercise.css'


interface ListeningModeProps {
  card: Card
  onCorrect: (latencyMs?: number, mode?: 'report' | 'move' | 'both') => void
  onWrong: (latencyMs?: number, mode?: 'report' | 'move' | 'both') => void
  onWrongAnswer?: (answer: string) => void
  variant?: 'practice' | 'blitz'
}

export default function ListeningMode({ card, onCorrect, onWrong, onWrongAnswer, variant = 'practice' }: ListeningModeProps) {
  const isBlitzVariant = variant === 'blitz'
  const answerId = useId()
  const [audioUnavailable, setAudioUnavailable] = useState(false)
  const onAudioError = useCallback(() => setAudioUnavailable(true), [])
  const onAudioStarted = useCallback(() => setAudioUnavailable(false), [])
  const [input, setInput] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [isExactAnswer, setIsExactAnswer] = useState(false)
  const [judged, setJudged] = useState<SpokenResult | null>(null)
  const [startTime] = useState(() => Date.now())

  const englishPhrase = card.english_phrase || card.en || ''
  
  const triggerConfetti = useCallback(async () => {
    const { default: confetti } = await import('canvas-confetti')
    confetti({
      disableForReducedMotion: true,
      particleCount: 80,
      spread: 60,
      origin: { y: 0.7 },
      colors: CELEBRATION_COLORS,
    })
    burstFollowThrough({ origin: { y: 0.7 } })
  }, [])

  const handleSubmit = useCallback((event?: React.FormEvent) => {
    event?.preventDefault()
    if (audioUnavailable || submitted || !input.trim()) return

    const exact = isPerfectSpeakingPhrase(input, englishPhrase)
    const accepted = exact || evaluateSpeakingAnswer({ expectedPhrase: englishPhrase, transcript: input })

    setIsExactAnswer(accepted)
    setJudged(accepted ? null : judgeSpoken(englishPhrase, input))
    setSubmitted(true)

    if (accepted) {
      if (!isBlitzVariant) triggerConfetti()
      feedback.success()
      onCorrect(undefined, 'report')
    } else {
      feedback.error()
      onWrongAnswer?.(input)
      onWrong(undefined, 'report')
    }
  }, [audioUnavailable, submitted, input, englishPhrase, isBlitzVariant, triggerConfetti, onCorrect, onWrong, onWrongAnswer])

  const handleNext = useCallback(() => {
    if (!submitted) return
    const latencyMs = Date.now() - startTime

    if (isExactAnswer) {
      onCorrect(latencyMs, 'move')
    } else {
      onWrong(latencyMs, 'move')
    }
  }, [submitted, isExactAnswer, onCorrect, onWrong, startTime])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && submitted) {
        e.preventDefault()
        handleNext()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [submitted, handleNext])

  if (submitted) {
    const other = judged?.verdict === 'other'
    return (
      <AnswerResult
        tone="listening"
        right={isExactAnswer}
        verdict={judged?.verdict ?? 'right'}
        title={isExactAnswer ? <>Você ouviu <em>tudo.</em></> : other ? <>Era <em>outra frase.</em></> : <>Faltou <em>um pedaço.</em></>}
        text={englishPhrase}
        marks={judged?.marks}
        meaning={card.portuguese_translation || card.pt || undefined}
        audio={<AudioButton className="speech-player" url={card.audio_url} fallbackText={englishPhrase} variant="game" />}
        given={isExactAnswer ? undefined : input.trim()}
        note={isExactAnswer ? 'Cada palavra chegou.' : other ? 'Ouça de novo acompanhando com os olhos.' : 'Ouça de novo prestando atenção no que está marcado.'}
        onNext={handleNext}
      />
    )
  }

  return (
    <div className="kx">
      <p className="kx-instruction"><Headphones aria-hidden="true" />Ouça e escreva</p>
      <div className="kx-stage">
        <AudioButton onPlaybackError={onAudioError} onPlaybackStarted={onAudioStarted} url={card.audio_url} fallbackText={englishPhrase} autoPlay variant="game" />
        <p>Toque para ouvir de novo.</p>
      </div>
      {audioUnavailable && <p role="status" className="kx-note">O áudio não abriu. Toque nele de novo ou <a href="/review">volte à revisão</a>. Nenhuma resposta foi avaliada.</p>}
      <form hidden={audioUnavailable} onSubmit={handleSubmit} className="kx-form">
        <input
          id={answerId}
          type="text"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="A frase que você ouviu"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          inputMode="text"
          data-testid="listening-input"
          aria-label="Sua resposta em inglês"
          className="kx-field"
        />
        <button type="submit" disabled={!input.trim()} data-testid="listening-submit" className="kx-go">
          Confirmar <ArrowRight aria-hidden="true" />
        </button>
      </form>
    </div>
  )
}
