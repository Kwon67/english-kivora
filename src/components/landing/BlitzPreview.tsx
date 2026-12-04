'use client'

import { useRef, useState } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import BlitzCelebration from './BlitzCelebration'
import { landingTrack } from './kivora/landingTrack'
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
  const [results, setResults] = useState<boolean[]>([])
  const prompt = useRef<HTMLParagraphElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const [resultHeight, setResultHeight] = useState<number>()
  const question = rounds[round]

  useGSAP(() => {
    if (!round) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('[data-round-content]', {
        opacity: .6, y: 4, duration: .16, ease: 'power2.out', clearProps: 'opacity,transform',
      })
    }, card.current!)
    return () => media.revert()
  }, { scope: card, dependencies: [round], revertOnUpdate: true })

  function advance() {
    if (round === rounds.length - 1) {
      setResultHeight(card.current?.offsetHeight)
      landingTrack('blitz_finished', { score, total: rounds.length })
    }
    prompt.current?.focus()
    setAnswer(null)
    setRound(round + 1)
  }

  return (
    <div ref={card} className={styles.blitzSample} style={{ minHeight: question ? undefined : resultHeight }}>
      <div className={styles.blitzHud}>
        <span>{question ? `Rodada ${round + 1} de ${rounds.length}` : 'Rodada concluída'}</span>
        <span key={score} className={score ? styles.scoreEarned : undefined}>{score} {score === 1 ? 'ponto' : 'pontos'}</span>
      </div>
      {question ? (
        <>
          <p data-round-content ref={prompt} tabIndex={-1} className={styles.blitzPrompt} aria-live="polite">
            <span key={round} lang="en">{question.phrase}</span>
          </p>
          <fieldset data-round-content>
            <legend>Escolha a tradução</legend>
            <div className={styles.blitzOptions}>
              {question.options.map((option, index) => (
                <button key={option} type="button" aria-disabled={answer !== null}
                  data-result={answer === null ? undefined : index === question.correct ? 'correct' : index === answer ? 'incorrect' : undefined}
                  onClick={() => {
                    if (answer !== null) return
                    if (round === 0) landingTrack('blitz_played')
                    setAnswer(index)
                    setResults([...results, index === question.correct])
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
        <BlitzCelebration score={score} total={rounds.length} titleRef={prompt} titleClassName={styles.blitzPrompt}
          replayClassName={styles.blitzNext}
          results={rounds.map((item, index) => ({ phrase: item.phrase, correct: results[index] ?? false }))}
          onReplay={() => {
            setScore(0)
            setResults([])
            setRound(0)
            requestAnimationFrame(() => prompt.current?.focus())
          }} />
      )}
    </div>
  )
}
