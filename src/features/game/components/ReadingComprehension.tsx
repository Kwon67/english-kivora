'use client'

import { useCallback, useMemo, useRef, useState } from 'react'
import { ArrowRight, BookOpen, Check, X } from 'lucide-react'
import type { Card } from '@/types/database.types'
import { getCardTypingTranslations } from '@/features/cards/lib/cardTranslations'
import { buildMultipleChoiceOptions } from '@/features/game/lib/multipleChoiceOptions'
import { feedback } from '@/lib/feedback'
import './exercise.css'

interface ReadingComprehensionProps {
  card: Card
  allCards: Card[]
  passageText: string
  onCorrect: (latencyMs?: number) => void
  onWrong: (latencyMs?: number) => void
}

export default function ReadingComprehension({
  card,
  allCards,
  passageText,
  onCorrect,
  onWrong,
}: ReadingComprehensionProps) {
  const [selected, setSelected] = useState<string | null>(null)
  const [isValidated, setIsValidated] = useState(false)
  const answers = useRef<HTMLDivElement>(null)
  const [startTime] = useState(() => Date.now())

  const acceptedAnswers = useMemo(() => getCardTypingTranslations(card), [card])
  const options = useMemo(() => buildMultipleChoiceOptions(card, allCards), [allCards, card])

  const handleCheck = useCallback(() => {
    if (!selected || isValidated) return

    setIsValidated(true)
    const latencyMs = Date.now() - startTime
    const normalizedSelected = selected.trim().toLowerCase()
    const isCorrect = acceptedAnswers.some(
      (answer) => answer.trim().toLowerCase() === normalizedSelected
    )

    const buttons = answers.current?.querySelectorAll('.kx-answer') ?? []
    const chosen = buttons[options.indexOf(selected)]
    if (isCorrect) {
      feedback.success(chosen)
      onCorrect(latencyMs)
    } else {
      feedback.error(chosen, { answer: buttons[options.findIndex((option) => acceptedAnswers.some((answer) => answer.trim().toLowerCase() === option.trim().toLowerCase()))] })
      onWrong(latencyMs)
    }
  }, [acceptedAnswers, isValidated, onCorrect, onWrong, options, selected, startTime])

  const accepted = acceptedAnswers.map((answer) => answer.trim().toLowerCase())

  return (
    <div className="kx">
      <p className="kx-instruction"><BookOpen aria-hidden="true" />Leia e responda</p>
      <article className="kx-passage" lang="en">{passageText}</article>
      <h2 className="kx-prompt kx-prompt--long" lang="en">{card.english_phrase}</h2>
      <div ref={answers} className="kx-answers" role="group" aria-label="Alternativas">
        {options.map((option, index) => {
          const right = accepted.includes(option.trim().toLowerCase())
          const result = isValidated ? right ? 'correct' : option === selected ? 'wrong' : 'muted' : undefined
          return (
            <button key={`${option}-${index}`} type="button" disabled={isValidated} onClick={() => setSelected(option)} aria-pressed={selected === option} data-result={result} className="kx-answer">
              <span>{option}</span>
              {result === 'wrong' ? <X aria-hidden="true" /> : (result === 'correct' || selected === option) && <Check aria-hidden="true" />}
            </button>
          )
        })}
      </div>
      <button type="button" onClick={handleCheck} disabled={!selected || isValidated} className="kx-go">
        Confirmar <ArrowRight aria-hidden="true" />
      </button>
      <p role="status" className="sr-only">{isValidated && (accepted.includes((selected ?? '').trim().toLowerCase()) ? 'Resposta correta.' : `Resposta incorreta. Resposta esperada: ${acceptedAnswers[0]}`)}</p>
    </div>
  )
}
