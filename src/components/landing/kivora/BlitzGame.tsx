'use client'

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { ArrowRight, Check, Play, X, Zap } from 'lucide-react'
import BlitzCelebration from '../BlitzCelebration'
import { landingTrack } from './landingTrack'
import styles from './BlitzGame.module.css'

const rounds = [
  { phrase: 'Take a seat', options: ['Entre', 'Sente-se', 'Espere aqui', 'Fique de pé'], correct: 1 },
  { phrase: 'I’m on my way', options: ['Estou perdido', 'Já cheguei', 'Vou embora', 'Estou a caminho'], correct: 3 },
  { phrase: 'See you soon', options: ['Até logo', 'Bom dia', 'Boa viagem', 'Prazer em conhecer'], correct: 0 },
]
const keys = ['A', 'B', 'C', 'D']
const roundMs = 10000
const revealMs = 1150
const countFrom = 3

type Stage = 'ready' | 'countdown' | 'play' | 'done'
type Outcome = { pick: number | null, right: boolean, gain: number }

/**
 * Blitz as a small game: press Jogar, a 3-2-1, then three timed rounds on a 2x2 board. Fast and in-a-row answers
 * score more. Every moving part is transform or opacity, the round clock is a CSS bar the browser runs itself,
 * and with reduced motion there is no countdown and no clock.
 */
export default function BlitzGame() {
  const [stage, setStage] = useState<Stage>('ready')
  const [count, setCount] = useState(countFrom)
  const [round, setRound] = useState(0)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [history, setHistory] = useState<boolean[]>([])
  const [points, setPoints] = useState(0)
  const [streak, setStreak] = useState(0)
  const [calm, setCalm] = useState(false)
  const timers = useRef<number[]>([])
  const locked = useRef(false)
  const clock = useRef<HTMLElement>(null)
  const prompt = useRef<HTMLParagraphElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const question = rounds[round]

  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setCalm(reduced.matches)
    sync()
    reduced.addEventListener('change', sync)
    const pending = timers.current
    return () => {
      reduced.removeEventListener('change', sync)
      pending.forEach(window.clearTimeout)
    }
  }, [])

  function later(run: () => void, ms: number) {
    timers.current.push(window.setTimeout(run, ms))
  }

  function begin() {
    setRound(0)
    setOutcome(null)
    setHistory([])
    setPoints(0)
    setStreak(0)
    locked.current = false
    setStage('play')
    requestAnimationFrame(() => prompt.current?.focus({ preventScroll: true }))
  }

  function start() {
    landingTrack('blitz_played')
    timers.current.forEach(window.clearTimeout)
    timers.current = []
    if (calm) return begin()
    setStage('countdown')
    setCount(countFrom)
    for (let step = 1; step <= countFrom; step++) later(() => setCount(countFrom - step), step * 620)
    later(begin, countFrom * 620 + 520)
  }

  function settle(pick: number | null) {
    if (locked.current || stage !== 'play') return
    locked.current = true
    const right = pick === question.correct
    const elapsed = Number(clock.current?.getAnimations()[0]?.currentTime ?? roundMs)
    const nextStreak = right ? streak + 1 : 0
    const gain = right ? 100 + Math.max(0, Math.round(50 * (1 - elapsed / roundMs))) + 50 * (nextStreak - 1) : 0
    setOutcome({ pick, right, gain })
    setStreak(nextStreak)
    setPoints(current => current + gain)
    setHistory(current => [...current, right])
    later(() => {
      if (round === rounds.length - 1) {
        const score = [...history, right].filter(Boolean).length
        landingTrack('blitz_finished', { score, total: rounds.length })
        setOutcome(null)
        setStage('done')
        requestAnimationFrame(() => prompt.current?.focus({ preventScroll: true }))
        return
      }
      locked.current = false
      setOutcome(null)
      setRound(round + 1)
      requestAnimationFrame(() => prompt.current?.focus({ preventScroll: true }))
    }, revealMs)
  }

  function onKey(event: KeyboardEvent) {
    if (stage !== 'play') return
    const index = '1234'.indexOf(event.key) >= 0 ? '1234'.indexOf(event.key) : keys.indexOf(event.key.toUpperCase())
    if (index < 0 || index >= question.options.length) return
    event.preventDefault()
    settle(index)
  }

  const score = history.filter(Boolean).length
  const status = outcome
    ? outcome.right ? `Acertou! Mais ${outcome.gain} pontos.`
      : outcome.pick === null ? `Tempo esgotado. A resposta era ${question.options[question.correct]}.`
        : `Errou. A resposta era ${question.options[question.correct]}.`
    : ''

  return (
    <div ref={root} className={styles.game} data-stage={stage} onKeyDown={onKey}>
      <div className={styles.board}>
        <span className={styles.mode}><Zap size={15} strokeWidth={2.2} aria-hidden="true" />Blitz</span>
        <div className={styles.progress}>
          <span className={styles.roundLabel}>Rodada {Math.min(round + 1, rounds.length)} de {rounds.length}</span>
          <ol className={styles.pips} aria-hidden="true">
            {rounds.map((_, index) => (
              <li key={index} data-state={history[index] === undefined
                ? index === round && stage === 'play' ? 'now' : 'todo'
                : history[index] ? 'right' : 'wrong'} />
            ))}
          </ol>
        </div>
        <span className={styles.score} aria-label={`${points} pontos`}>
          <span key={points} className={points ? styles.bump : undefined}>{points}</span>
          <small aria-hidden="true">pts</small>
        </span>
      </div>

      <div className={styles.clock} aria-hidden="true">
        {stage === 'play' && !calm && (
          <i ref={clock} key={round} data-stopped={outcome ? '' : undefined} style={{ '--round': `${roundMs}ms` } as CSSProperties}
            onAnimationEnd={event => { if (!event.pseudoElement) settle(null) }} />
        )}
      </div>

      <div className={styles.stage}>
        {stage === 'ready' && (
          <div className={styles.ready}>
            <p className={styles.readyTitle}>Pronto pra rodada?</p>
            <p className={styles.readyText}>
              3 frases{calm ? '' : ', 10 segundos cada'}. Resposta rápida e acertos seguidos valem mais.
            </p>
            {/* A sample of what a round asks, so the card shows the game before it starts. */}
            <p className={styles.readySample}>
              <span className={styles.readySampleTag}>Exemplo</span>
              <span lang="en" className={styles.readySampleEn}>See you soon</span>
              <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
              <span>Até logo</span>
            </p>
            <button type="button" className={styles.play} onClick={start}>
              <span className={styles.playHalo} aria-hidden="true" />
              <Play size={18} strokeWidth={2.2} fill="currentColor" aria-hidden="true" />Jogar
            </button>
          </div>
        )}

        {stage === 'countdown' && (
          <p className={styles.count} aria-live="assertive">
            <span key={count}>{count > 0 ? count : 'Vai!'}</span>
          </p>
        )}

        {stage === 'play' && (
          <div key={round} className={styles.round}>
            <div className={styles.roundTop}>
              <span>Qual é a tradução?</span>
              {streak >= 2 && <span key={streak} className={styles.combo}>Combo ×{streak}</span>}
            </div>
            <p ref={prompt} tabIndex={-1} className={styles.phrase}><span lang="en">{question.phrase}</span></p>
            <div className={styles.tiles} role="group" aria-label="Escolha a tradução">
              {question.options.map((option, index) => {
                const result = !outcome ? undefined
                  : index === question.correct ? 'right'
                    : index === outcome.pick ? 'wrong' : 'rest'
                return (
                  <button key={option} type="button" className={styles.tile} data-result={result}
                    aria-disabled={outcome ? true : undefined} style={{ '--i': index } as CSSProperties}
                    onClick={() => settle(index)}>
                    <kbd aria-hidden="true">
                      {result === 'right' ? <Check size={14} strokeWidth={3} /> : result === 'wrong' ? <X size={14} strokeWidth={3} /> : keys[index]}
                    </kbd>
                    <span>{option}</span>
                  </button>
                )
              })}
            </div>
            {outcome && outcome.pick === null && <span className={styles.timeUp} aria-hidden="true">Tempo!</span>}
          </div>
        )}

        {stage === 'done' && (
          <BlitzCelebration score={score} total={rounds.length} titleRef={prompt} titleClassName={styles.resultTitle}
            replayClassName={styles.replay}
            results={rounds.map((item, index) => ({ phrase: item.phrase, correct: history[index] ?? false }))}
            onReplay={start} />
        )}
      </div>

      <p className={styles.status} role="status">{status}</p>
    </div>
  )
}
