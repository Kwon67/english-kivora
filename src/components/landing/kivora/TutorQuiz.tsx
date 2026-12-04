'use client'

import { useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type Ref } from 'react'
import { ArrowRight, Check, Lightbulb, X } from 'lucide-react'
import { easeOutExpo } from './cssEnter'
import styles from './TutorQuiz.module.css'
import { landingTrack } from './landingTrack'

type Example = { phrase: string, answer: string, other: string, tip: string }

const examples: Example[] = [
  { phrase: 'Can I have a coffee, please?', answer: 'Um café, por favor.', other: 'Onde fica a cafeteria?', tip: '“Can I have…” é uma forma educada de fazer um pedido.' },
  { phrase: 'Nice to meet you!', answer: 'Prazer em conhecer você!', other: 'Até a próxima!', tip: 'Use esta expressão quando conhecer alguém.' },
  { phrase: 'Could you say that again?', answer: 'Pode repetir, por favor?', other: 'Você já terminou?', tip: 'Pedir para repetir também faz parte de uma boa conversa.' },
]

type Answer = 'right' | 'wrong' | null
type Spot = { x: number, y: number }
const quiet = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Where on the button the colour spreads from: the tap point, or the middle for a key press. */
function spotOf(event: PointerEvent<HTMLButtonElement>): Spot {
  const box = event.currentTarget.getBoundingClientRect()
  return { x: event.clientX - box.left, y: event.clientY - box.top }
}

function Question({ item, answer, spots, entering, onChoose, onNext, nextRef, firstRef }: {
  item: Example, answer: Answer, spots: Record<number, Spot>, entering: boolean,
  onChoose?: (option: number, spot: Spot | null) => void, onNext?: () => void,
  nextRef?: Ref<HTMLButtonElement>, firstRef?: Ref<HTMLButtonElement>,
}) {
  const pressed = useRef<Record<number, Spot>>({})
  return (
    <div className={styles.question} data-entering={entering || undefined}>
      <p className={styles.phrase} lang="en">
        {`“${item.phrase}”`.split(' ').map((word, position) => (
          <span key={position} style={{ '--i': position } as CSSProperties}>{word}</span>
        )).flatMap((word, position) => position ? [' ', word] : [word])}
      </p>
      <p className={styles.prompt}>O que você diria em português?</p>
      <div className={styles.choices}>
        {[item.answer, item.other].map((text, option) => {
          const result = option === 0 ? (answer === 'right' ? 'correct' : answer === 'wrong' ? 'hint' : undefined) : (answer === 'wrong' ? 'wrong' : undefined)
          const spot = spots[option]
          return (
            <button key={text} type="button" ref={option === 0 ? firstRef : undefined}
              className={styles.choice} data-result={result}
              disabled={answer === 'right' || (answer === 'wrong' && option === 1)}
              style={spot ? { '--x': `${spot.x}px`, '--y': `${spot.y}px` } as CSSProperties : undefined}
              onPointerDown={event => { pressed.current[option] = spotOf(event) }}
              onClick={() => { onChoose?.(option, pressed.current[option] ?? null); delete pressed.current[option] }}>
              <i className={styles.fill} aria-hidden="true" />
              <span className={styles.choiceText}>{text}</span>
              <span className={styles.mark} aria-hidden="true">
                {result === 'correct' ? <span className={styles.draw}><span><Check size={18} strokeWidth={2.4} /></span></span>
                  : result === 'wrong' ? <X key="x" size={16} strokeWidth={2.4} className={styles.cross} />
                    : <span className={styles.key}>{option + 1}</span>}
              </span>
            </button>
          )
        })}
      </div>
      <div className={styles.feedback} aria-live="polite" aria-atomic="true">
        <p key={answer ?? 'idle'} data-tone={answer ?? undefined}>
          {answer === 'right' ? <><Check size={17} aria-hidden="true" /><span>{item.tip}</span></>
            : answer === 'wrong' ? <><Lightbulb size={17} aria-hidden="true" /><span>Quase! Pense na intenção da frase: a resposta certa acendeu aí em cima.</span></>
              : <span>Experimente. Aprender começa com uma tentativa.</span>}
        </p>
      </div>
      <div className={styles.actions}>
        {answer === 'right' && (
          <button ref={nextRef} type="button" className={styles.next} onClick={onNext}>
            Próxima expressão <ArrowRight size={17} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}

/**
 * The tutor's little quiz, for the Kivora landing only. A tap spreads the answer's colour from where the finger
 * landed: the right one fills, draws its check and bounces; the wrong one shakes while the right one lights up.
 * The next expression slides in over the last one and the counter rolls. Every move is transform or opacity.
 */
export default function TutorQuiz() {
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState<Answer>(null)
  const [spots, setSpots] = useState<Record<number, Spot>>({})
  const [run, setRun] = useState(0)
  const [leaving, setLeaving] = useState<{ index: number, spots: Record<number, Spot>, run: number } | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const first = useRef<HTMLButtonElement>(null)

  function choose(option: number, spot: Spot | null) {
    const button = stage.current?.querySelector<HTMLElement>(`:scope > [data-in] button:nth-of-type(${option + 1})`)
    const middle = button ? { x: button.offsetWidth / 2, y: button.offsetHeight / 2 } : { x: 0, y: 0 }
    setSpots(current => ({ ...current, [option]: spot ?? middle }))
    const right = option === 0
    landingTrack('tutor_quiz_answer', { correct: right })
    setAnswer(right ? 'right' : 'wrong')
    if (right) requestAnimationFrame(() => next.current?.focus({ preventScroll: true }))
  }

  function advance() {
    setLeaving({ index, spots, run })
    setIndex((index + 1) % examples.length)
    setAnswer(null)
    setSpots({})
    setRun(current => current + 1)
    requestAnimationFrame(() => first.current?.focus({ preventScroll: true }))
  }

  // The answered expression leaves to the left while the next one arrives from the right.
  useLayoutEffect(() => {
    const box = stage.current
    if (!box || run === 0) return
    const outgoing = box.querySelector<HTMLElement>(':scope > [data-out]')
    const incoming = box.querySelector<HTMLElement>(':scope > [data-in]')
    if (quiet() || typeof Element.prototype.animate !== 'function') { setLeaving(null); return }
    const animations: Animation[] = []
    if (incoming) animations.push(incoming.animate([{ transform: 'translate3d(44px, 0, 0)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 640, easing: easeOutExpo, fill: 'backwards', delay: 70 }))
    if (outgoing) {
      const out = outgoing.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate3d(-36px, 0, 0)', opacity: 0 }], { duration: 280, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' })
      animations.push(out)
      out.finished.then(() => setLeaving(current => current?.run === run - 1 ? null : current), () => {})
    }
    return () => animations.forEach(animation => animation.cancel())
  }, [run])

  return (
    <div className={styles.quiz}>
      <div className={styles.meta}>
        <span className={styles.live}><i /> INGLÊS NA VIDA REAL</span>
        <span className={styles.count} aria-label={`Expressão ${index + 1} de ${examples.length}`}>
          <span className={styles.roll}><span key={run}>0{index + 1}</span></span> / 0{examples.length}
        </span>
      </div>
      <div ref={stage} className={styles.stage}>
        {leaving && (
          <div key={`out-${leaving.run}`} data-out className={styles.layer} aria-hidden="true" inert>
            <Question item={examples[leaving.index]} answer="right" spots={leaving.spots} entering={false} />
          </div>
        )}
        <div key={`in-${run}`} data-in className={styles.layer}>
          <Question item={examples[index]} answer={answer} spots={spots} entering={run > 0}
            onChoose={choose} onNext={advance} nextRef={next} firstRef={first} />
        </div>
      </div>
    </div>
  )
}
