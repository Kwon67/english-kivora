'use client'

import { Fragment, useMemo, useState } from 'react'
import { ArrowRight, TextCursorInput } from 'lucide-react'
import AudioButton from '@/components/ui/AudioButton'
import AnswerResult from '@/features/game/components/AnswerResult'
import '@/features/game/components/exercise.css'
import { markPhrase } from '@/features/game/lib/spokenForm'
import { buildClozeChallenge } from '@/features/review/lib/clozeChallenge'
import { feedback } from '@/lib/feedback'
import type { ContinuousPhrase } from '../lib/types'

/** Completar: a frase com um buraco e as palavras embaixo. Um toque põe, outro toque tira. */
export default function ClozeMode({ phrase, others, onAnswer, onNext }: {
  phrase: ContinuousPhrase
  others: string[]
  onAnswer: (right: boolean) => void
  onNext: () => void
}) {
  // As palavras de baixo saem das outras frases da rodada, e ficam as mesmas até o fim do exercício.
  const [pool] = useState(others)
  const challenge = useMemo(() => buildClozeChallenge(phrase.english, pool), [phrase.english, pool])
  const [placed, setPlaced] = useState<(number | null)[]>(() => challenge?.answers.map(() => null) ?? [])
  const [right, setRight] = useState<boolean | null>(null)
  if (!challenge) return null

  const words = placed.map((index) => (index === null ? '' : challenge.options[index]))
  const built = challenge.segments.map((segment, index) => segment + (words[index] ?? '')).join('')
  const open = placed.indexOf(null)

  function put(option: number) {
    if (open < 0) return
    feedback.click()
    setPlaced((current) => current.map((value, index) => (index === open ? option : value)))
  }
  function take(gap: number) {
    feedback.click()
    setPlaced((current) => current.map((value, index) => (index === gap ? null : value)))
  }
  function check() {
    if (open >= 0 || right !== null || !challenge) return
    const isRight = challenge.answers.every((answer, index) => words[index].toLowerCase() === answer.toLowerCase())
    setRight(isRight)
    onAnswer(isRight)
  }

  if (right !== null) {
    return (
      <AnswerResult
        tone="writing"
        right={right}
        verdict={right ? 'right' : 'almost'}
        title={right ? <>Frase <em>completa.</em></> : <>Era <em>outra palavra.</em></>}
        text={phrase.english}
        marks={right ? undefined : markPhrase(phrase.english, built)}
        meaning={phrase.portuguese}
        audio={<AudioButton className="speech-player" url={phrase.audioUrl} fallbackText={phrase.english} autoPlay variant="game" />}
        given={right ? undefined : built}
        note={right ? 'A palavra certa no lugar certo.' : 'O que está marcado é a palavra que faltava.'}
        onNext={onNext}
      />
    )
  }

  return (
    <div className="kx" data-testid="continuous-cloze">
      <p className="kx-instruction"><TextCursorInput aria-hidden="true" />Complete a frase</p>
      <div className="kx-meet-phrase">
        <h2 className="kx-prompt kx-prompt--long kx-cloze" lang="en">
          {challenge.segments.map((segment, index) => (
            <Fragment key={index}>
              {segment}
              {index < challenge.answers.length ? (
                <button type="button" className="kx-gap" data-filled={words[index] ? true : undefined} data-open={index === open || undefined} disabled={!words[index]} onClick={() => take(index)}
                  aria-label={words[index] ? `Tirar ${words[index]}` : 'Espaço vazio'}>{words[index] || '\u00a0'}</button>
              ) : null}
            </Fragment>
          ))}
        </h2>
        <p lang="pt-BR">{phrase.portuguese}</p>
      </div>
      <div className="kx-words" role="group" aria-label="Palavras">
        {challenge.options.map((option, index) => (
          <button key={index} type="button" lang="en" className="kx-word" data-used={placed.includes(index) || undefined} disabled={placed.includes(index) || open < 0} onClick={() => put(index)}>{option}</button>
        ))}
      </div>
      <button type="button" onClick={check} disabled={open >= 0} className="kx-go">Confirmar <ArrowRight aria-hidden="true" /></button>
    </div>
  )
}
