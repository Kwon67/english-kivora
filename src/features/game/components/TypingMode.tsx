'use client'

import { CELEBRATION_COLORS } from '@/lib/brandColors'
import { burstFollowThrough } from '@/lib/celebrate'
import { useState, useCallback, useEffect } from 'react'
import { ArrowRight, PenLine } from 'lucide-react'
import { getCardTypingTranslations } from '@/features/cards/lib/cardTranslations'
import { matchEnglishAnswer } from '@/features/game/lib/englishAnswerMatching'
import { matchTypingAnswer, type TypingAnswerMatchKind } from '@/lib/utils'
import type { Card } from '@/types/database.types'
import AudioButton from '@/components/ui/AudioButton'
import { feedback } from '@/lib/feedback'
import { judgeSpoken, markPhrase } from '@/features/game/lib/spokenForm'
import AnswerResult from './AnswerResult'
import './exercise.css'


/**
 * Para que lado a digitação vai.
 *
 * `pt-to-en` é PRODUÇÃO: a pessoa lê o português e escreve a frase em inglês de memória. Até
 * existir, nenhum modo do app pedia isso — todos mostravam o inglês e cobravam o português, ou
 * seja, mediam compreensão e chamavam de produção. É o padrão agora.
 *
 * `en-to-pt` é COMPREENSÃO: vê o inglês, escreve o sentido. Continua útil enquanto o card está
 * sendo aprendido (produzir de memória uma frase vista duas vezes é pedir demais), e é o que a
 * revisão usa antes de o card amadurecer.
 */
export type TypingDirection = 'pt-to-en' | 'en-to-pt'

interface TypingModeProps {
  card: Card
  onCorrect: (latencyMs?: number, mode?: 'report' | 'move' | 'both') => void
  onWrong: (latencyMs?: number, mode?: 'report' | 'move' | 'both') => void
  /**
   * O veredito bruto no momento da resposta. `onWrong` junta "quase" e "errado" num balde só, o
   * que basta para o jogo; a revisão precisa distinguir os dois para limitar a nota.
   */
  onResult?: (result: TypingAnswerMatchKind) => void
  onWrongAnswer?: (answer: string) => void
  variant?: 'practice' | 'blitz'
  direction?: TypingDirection
}

export default function TypingMode({
  card,
  onCorrect,
  onWrong,
  onResult,
  onWrongAnswer,
  variant = 'practice',
  direction = 'pt-to-en',
}: TypingModeProps) {
  const isBlitzVariant = variant === 'blitz'
  const isProduction = direction === 'pt-to-en'
  const englishPhrase = card.english_phrase || card.en || ''
  const portuguesePhrase = card.portuguese_translation || card.pt || ''
  // Na produção o prompt é o português e o gabarito é o inglês; na compreensão, o contrário.
  const promptText = isProduction ? portuguesePhrase : englishPhrase
  const referenceAnswer = isProduction
    ? englishPhrase
    : getCardTypingTranslations(card)[0]
  const [input, setInput] = useState('')
  const [answerResult, setAnswerResult] =
    useState<TypingAnswerMatchKind | null>(null)
  const [startTime] = useState(() => Date.now())

  const submitted = answerResult !== null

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

  const handleSubmit = useCallback(
    (event?: React.FormEvent) => {
      event?.preventDefault()
      if (submitted || !input.trim()) return

      const result = isProduction
        ? matchEnglishAnswer(input, englishPhrase)
        : matchTypingAnswer(input, getCardTypingTranslations(card))

      setAnswerResult(result)
      onResult?.(result)
      const latencyMs = Date.now() - startTime

      if (isBlitzVariant) {
        if (result === 'exact') {
          feedback.success()
          onCorrect(latencyMs, 'move')
        } else {
          feedback.error()
          if (isProduction && result === 'wrong') onWrongAnswer?.(input)
          onWrong(latencyMs, 'move')
        }
        return
      }

      if (result === 'exact') {
        triggerConfetti()
        feedback.success()
        onCorrect(undefined, 'report')
      } else if (result === 'partial') {
        feedback.click()
        onWrong(undefined, 'report')
      } else {
        feedback.error()
        onWrong(undefined, 'report')
      }
    },
    [
      isBlitzVariant,
      isProduction,
      englishPhrase,
      submitted,
      input,
      card,
      startTime,
      triggerConfetti,
      onCorrect,
      onWrong,
      onResult,
      onWrongAnswer,
    ],
  )

  const handleNext = useCallback(() => {
    if (!answerResult) return
    const latencyMs = Date.now() - startTime

    if (answerResult === 'exact') {
      onCorrect(latencyMs, 'move')
      return
    }

    onWrong(latencyMs, 'move')
  }, [answerResult, onCorrect, onWrong, startTime])

  // Teclado para avançar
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

  if (answerResult && !isBlitzVariant) {
    const right = answerResult === 'exact'
    // Só o inglês tem corretor palavra a palavra; na tradução livre a referência aparece inteira.
    const judged = isProduction && !right ? { verdict: judgeSpoken(englishPhrase, input).verdict, marks: markPhrase(englishPhrase, input) } : null
    return (
      <AnswerResult
        tone="writing"
        right={right}
        verdict={right ? 'right' : judged?.verdict === 'other' ? 'other' : 'almost'}
        title={right ? <>Frase <em>certa.</em></> : answerResult === 'partial' ? <>Quase <em>lá.</em></> : <>Ainda <em>não.</em></>}
        text={referenceAnswer}
        marks={judged?.marks}
        lang={isProduction ? 'en' : 'pt-BR'}
        meaning={promptText}
        audio={<AudioButton className="speech-player" url={card.audio_url} fallbackText={englishPhrase} autoPlay={isProduction} variant="game" />}
        given={right ? undefined : input.trim()}
        note={right ? 'Escreveu tudo, do jeito que se diz.'
          : answerResult === 'partial'
            ? isProduction ? 'As palavras estão certas, mas escapou um artigo ou uma letra.' : 'O sentido bate, mas a forma ainda não está exata.'
            : isProduction && judged?.verdict !== 'other' && judged?.marks.some((mark) => !mark.heard) ? 'O que está marcado é o que ainda falta.' : 'Leia a frase com calma. Ela volta logo.'}
        onNext={handleNext}
      />
    )
  }

  return (
    <div className="kx">
      <div className="kx-top">
        <p className="kx-instruction"><PenLine aria-hidden="true" />{isProduction ? 'Escreva em inglês' : 'Escreva a tradução'}</p>
        {/* Na produção o áudio do inglês entregaria a resposta: só toca depois de responder. */}
        {!isProduction && <AudioButton url={card.audio_url} fallbackText={englishPhrase} autoPlay={true} variant="game" />}
      </div>
      <h2 data-testid="typing-question" className={`kx-prompt${promptText.length > 34 ? ' kx-prompt--long' : ''}`} lang={isProduction ? 'pt-BR' : 'en'}>{promptText}</h2>
      <form onSubmit={handleSubmit} className="kx-form">
        <input
          type="text"
          value={input}
          onChange={(event) => {
            if (!submitted) setInput(event.target.value)
          }}
          placeholder={isProduction ? 'A frase em inglês' : 'A tradução em português'}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          inputMode="text"
          data-testid="typing-input"
          aria-label={isProduction ? 'Frase em inglês' : 'Tradução em português'}
          className="kx-field"
        />
        <button type="submit" disabled={submitted || !input.trim()} data-testid="typing-submit" className="kx-go">
          Confirmar <ArrowRight aria-hidden="true" />
        </button>
      </form>
    </div>
  )
}
