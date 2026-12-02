'use client'

import { useRef, useState } from 'react'
import styles from './LandingSpread.module.css'

const rounds = [
  { phrase: 'Take a seat', options: ['Entre', 'Sente-se', 'Espere aqui'], correct: 1 },
  { phrase: 'I’m on my way', options: ['Estou perdido', 'Já cheguei', 'Estou a caminho'], correct: 2 },
  { phrase: 'See you soon', options: ['Até logo', 'Prazer em conhecer você', 'Bom dia'], correct: 0 },
]

export default function BlitzPreview() {
  const [round, setRound] = useState(0)
  const [answer, setAnswer] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const prompt = useRef<HTMLParagraphElement>(null)
  const question = rounds[round]

  function advance() {
    prompt.current?.focus()
    setAnswer(null)
    setRound(round + 1)
  }

  return (
    <div className={styles.blitzSample}>
      <div className={styles.blitzHud}>
        <span>{question ? `Rodada ${round + 1} de ${rounds.length}` : 'Rodada concluída'}</span>
        <span>{score} {score === 1 ? 'ponto' : 'pontos'}</span>
      </div>
      <p ref={prompt} tabIndex={-1} className={styles.blitzPrompt} aria-live="polite">
        {question ? <span lang="en">{question.phrase}</span> : `Você acertou ${score} de ${rounds.length}.`}
      </p>
      {question ? (
        <>
          <fieldset>
            <legend>Escolha a tradução</legend>
            <div className={styles.blitzOptions}>
              {question.options.map((option, index) => (
                <button key={option} type="button" aria-disabled={answer !== null}
                  data-result={answer === null ? undefined : index === question.correct ? 'correct' : index === answer ? 'incorrect' : undefined}
                  onClick={() => {
                    if (answer !== null) return
                    setAnswer(index)
                    if (index === question.correct) setScore(score + 1)
                  }}>
                  {option}
                </button>
              ))}
            </div>
          </fieldset>
          <p className={styles.blitzFeedback} role="status">{answer === null ? '' : answer === question.correct
            ? 'Acertou! Você ganhou 1 ponto.'
            : `Resposta correta: ${question.options[question.correct]}.`}</p>
          <button type="button" className={styles.blitzNext} onClick={advance} disabled={answer === null}>
            {round === rounds.length - 1 ? 'Ver resultado' : 'Próxima rodada'}
          </button>
        </>
      ) : (
        <button type="button" className={styles.blitzNext} onClick={() => {
          prompt.current?.focus()
          setScore(0)
          setRound(0)
        }}>Jogar de novo</button>
      )}
    </div>
  )
}
