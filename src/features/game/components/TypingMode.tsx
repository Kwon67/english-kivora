'use client'

import { CELEBRATION_COLORS } from '@/lib/brandColors'
import { burstFollowThrough } from '@/lib/celebrate'
import { useState, useCallback, useEffect } from 'react'
import { Check, Minus, X } from 'lucide-react'
import { getCardTypingTranslations } from '@/features/cards/lib/cardTranslations'
import { matchEnglishAnswer } from '@/features/game/lib/englishAnswerMatching'
import { matchTypingAnswer, type TypingAnswerMatchKind } from '@/lib/utils'
import type { Card } from '@/types/database.types'
import AudioButton from '@/components/ui/AudioButton'
import { feedback } from '@/lib/feedback'
import { primaryBtn } from '@/lib/brandUi'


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
  const isExactAnswer = answerResult === 'exact'
  const isPartialAnswer = answerResult === 'partial'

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

  return (
    <div
      data-tone="writing"
      className={`exercise-prompt ${isBlitzVariant ? 'home-frosted-subtle rounded-container border border-brand-dark' : 'game-glass-card'} mx-auto w-full max-w-[760px] p-5 sm:p-7`}
    >
      <div>
        <p className="section-kicker">
          {isProduction ? 'Reconstrua a frase estudada' : 'Escreva a tradução'}
        </p>
        {/* Stacked on phones: sitting inline, the audio button stole enough width that a long
            prompt wrapped to one word per line. Side by side again from `sm` where there's room. */}
        <div className="mt-3 flex items-start justify-between gap-3">
          <h2
            data-testid="typing-question"
            className="min-w-0 break-words text-2xl font-medium leading-tight text-text sm:text-4xl"
          >
            {promptText}
          </h2>
          {/* Na produção o áudio do inglês entregaria a resposta: só toca depois de responder. */}
          {!isProduction ? (
            <AudioButton
              url={card.audio_url}
              fallbackText={englishPhrase}
              autoPlay={true}
              variant="game"
              className="shrink-0 sm:mt-1"
            />
          ) : null}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-5">
        <div className="relative">
          <input
            type="text"
            value={input}
            onChange={(event) => {
              if (submitted) return
              setInput(event.target.value)
            }}
            placeholder={
              isProduction
                ? 'Digite a frase em inglês...'
                : 'Digite a tradução em português...'
            }
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            inputMode="text"
            data-testid="typing-input"
            aria-label={
              isProduction ? 'Frase em inglês' : 'Tradução em português'
            }
            className={`touch-manipulation w-full rounded-control border px-4 py-3.5 pr-14 text-base font-semibold text-text outline-none transition-all placeholder:text-text-subtle ${
              submitted
                ? answerResult === 'exact'
                  ? 'border-primary/20 bg-primary-light'
                  : answerResult === 'partial'
                    ? 'border-[rgba(115,88,2,0.18)] bg-[rgba(115,88,2,0.08)]'
                    : 'border-[rgba(186,26,26,0.18)] bg-[rgba(186,26,26,0.07)] animate-shake'
                : 'home-frosted-subtle border-brand-dark/15 focus:border-brand-dark focus:shadow-offset-accent'
            }`}
          />

          {submitted && (
            <div
              className={`absolute right-4 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full ${
                answerResult === 'exact'
                  ? 'bg-primary text-on-primary'
                  : answerResult === 'partial'
                    ? 'bg-[var(--color-accent)] text-on-primary'
                    : 'bg-[var(--color-error)] text-on-primary'
              }`}
            >
              {isExactAnswer ? (
                <Check className="h-4 w-4" strokeWidth={1.5} />
              ) : isPartialAnswer ? (
                <Minus className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <X className="h-4 w-4" strokeWidth={1.5} />
              )}
            </div>
          )}
        </div>

        {!submitted && (
          <button
            type="submit"
            disabled={!input.trim()}
            data-testid="typing-submit"
            className={
              isBlitzVariant
                ? `${primaryBtn} touch-manipulation mt-4 w-full py-4`
                : 'btn-primary touch-manipulation mt-4 w-full py-4'
            }
          >
            Confirmar resposta
          </button>
        )}
      </form>

      {submitted && (
        <div
          className={`mt-5 animate-fade-in rounded-container border p-5 ${
            answerResult === 'exact'
              ? 'home-frosted-subtle border-brand-dark/20'
              : answerResult === 'partial'
                ? 'border-[rgba(115,88,2,0.16)] bg-[rgba(115,88,2,0.07)]'
                : 'border-[rgba(186,26,26,0.18)] bg-[rgba(186,26,26,0.05)]'
          }`}
        >
          {answerResult === 'wrong' ? (
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-text-subtle">
                {isProduction ? 'Frase de referência' : 'Tradução de referência'}
              </p>
              <p className="mt-3 text-2xl font-semibold text-[var(--color-error)]">
                &quot;{referenceAnswer}&quot;
              </p>
              {isProduction ? (
                <AudioButton
                  url={card.audio_url}
                  fallbackText={englishPhrase}
                  autoPlay={true}
                  variant="game"
                  className="mx-auto mt-3"
                />
              ) : null}
            </div>
          ) : answerResult === 'partial' ? (
            <div className="text-left">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-text-subtle">
                    Quase lá
                  </p>
                  <p className="mt-2 text-lg font-semibold leading-snug text-text">
                    {isProduction
                      ? 'As palavras estão certas, mas escapou um artigo ou uma letra.'
                      : 'O sentido bate, mas a forma ainda não está exata.'}
                  </p>
                </div>
                <span className="inline-flex shrink-0 rounded-label home-frosted-subtle px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">
                  Parcial
                </span>
              </div>
              <div className="mt-4 rounded-container home-frosted-subtle border border-brand-dark/15 px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-text-subtle">
                  Referência
                </p>
                <p className="mt-1 text-base font-semibold text-text">
                  &quot;{referenceAnswer}&quot;
                </p>
                {isProduction ? (
                  <AudioButton
                    url={card.audio_url}
                    fallbackText={englishPhrase}
                    autoPlay={true}
                    variant="game"
                    className="mt-2"
                  />
                ) : null}
              </div>
            </div>
          ) : (
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                Excelente
              </p>
              <p className="mt-3 text-lg font-semibold text-primary">
                Resposta exata. Quando quiser, siga para o próximo card.
              </p>
              {isProduction ? (
                <AudioButton
                  url={card.audio_url}
                  fallbackText={englishPhrase}
                  autoPlay={true}
                  variant="game"
                  className="mx-auto mt-3"
                />
              ) : null}
            </div>
          )}

          <button
            type="button"
            onClick={handleNext}
            className={`mt-5 w-full py-3 ${answerResult === 'partial' ? 'btn-ghost border-border bg-surface-container-lowest/78 text-text hover:bg-surface-container-low' : 'btn-primary'}`}
          >
            Ir para a próxima
          </button>
        </div>
      )}
    </div>
  )
}
