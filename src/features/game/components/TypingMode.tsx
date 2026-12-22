'use client'

import { useState, useCallback, useEffect } from 'react'
import { ArrowRight, PenLine } from 'lucide-react'
import { getCardTypingTranslations } from '@/features/cards/lib/cardTranslations'
import { explainMeaning } from '@/features/cards/lib/meaning/explainChange'
import { gradeEnglishAnswer, gradePortugueseAnswer, prepareGrading, type AnswerGrade } from '@/features/cards/lib/meaning/gradeAnswer'
import type { TypingAnswerMatchKind } from '@/lib/utils'
import type { Card } from '@/types/database.types'
import AudioButton from '@/components/ui/AudioButton'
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
  const [grade, setGrade] = useState<AnswerGrade | null>(null)
  const [startTime] = useState(() => Date.now())

  const answerResult = grade?.kind ?? null
  const submitted = grade !== null

  useEffect(() => prepareGrading(englishPhrase), [englishPhrase])

  const handleSubmit = useCallback(
    (event?: React.FormEvent) => {
      event?.preventDefault()
      if (submitted || !input.trim()) return

      const graded = isProduction
        ? gradeEnglishAnswer(input, englishPhrase, portuguesePhrase)
        : gradePortugueseAnswer(input, getCardTypingTranslations(card), englishPhrase)
      const result = graded.kind

      setGrade(graded)
      onResult?.(result)
      const latencyMs = Date.now() - startTime

      if (isBlitzVariant) {
        if (result === 'exact') {
          onCorrect(latencyMs, 'move')
        } else {
          if (isProduction && result === 'wrong') onWrongAnswer?.(input)
          onWrong(latencyMs, 'move')
        }
        return
      }

      if (result === 'exact') {
        onCorrect(undefined, 'report')
      } else {
        onWrong(undefined, 'report')
      }
    },
    [
      isBlitzVariant,
      isProduction,
      englishPhrase,
      portuguesePhrase,
      submitted,
      input,
      card,
      startTime,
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

  if (grade && !isBlitzVariant) {
    const right = grade.kind === 'exact'
    // O que mudou o sentido, dito em cima da frase da lição.
    const reason = isProduction || right ? null : explainMeaning(grade.changes, referenceAnswer, input)
    // Só o inglês tem corretor palavra a palavra; na tradução livre a referência aparece inteira.
    const judged = isProduction && !right ? { verdict: judgeSpoken(englishPhrase, input).verdict, marks: markPhrase(englishPhrase, input) } : null
    return (
      <AnswerResult
        tone="writing"
        right={right}
        verdict={right ? 'right' : judged?.verdict === 'other' ? 'other' : 'almost'}
        cue={answerResult === 'partial' ? 'almost' : 'wrong'}
        title={grade.otherWay ? <>Certo, <em>do seu jeito.</em></> : right ? <>Frase <em>certa.</em></> : answerResult === 'partial' ? <>Quase <em>lá.</em></> : <>Ainda <em>não.</em></>}
        text={referenceAnswer}
        marks={judged?.marks}
        lang={isProduction ? 'en' : 'pt-BR'}
        meaning={promptText}
        audio={<AudioButton className="speech-player" url={card.audio_url} fallbackText={englishPhrase} autoPlay={isProduction} variant="game" />}
        given={right && !grade.otherWay ? undefined : input.trim()}
        note={grade.otherWay ? 'O sentido é o mesmo, e conta como acerto. A frase de cima é a da lição.'
          : right ? 'Escreveu tudo, do jeito que se diz.'
          : answerResult === 'partial'
            ? isProduction ? 'As palavras estão certas, mas escapou um artigo ou uma letra.' : 'O sentido está certo, só escapou uma letra.'
            : reason ? reason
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
