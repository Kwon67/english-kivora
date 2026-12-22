'use client'

import { Fragment, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ArrowRight, Check, PenLine, RotateCcw } from 'lucide-react'
import AudioButton from '@/components/ui/AudioButton'
import { getCardReasonLabel, type CardReasonTag } from '@/features/learning/lib/cardIntelligence'
import { buildClozeChallenge } from '../lib/clozeChallenge'
import { scheduleReview, toSchedulingState, formatMinutesEstimate } from '../lib/learningSteps'
import { REVIEW_GRADE } from '../lib/reviewGrades'
import { isGradeAllowedAfterPractice, type PracticeOutcome } from '../lib/practiceOutcome'
import { feedback } from '@/lib/feedback'
import type { DueCard } from './GuidedReviewClient'
import './review-session.css'

export const GRADES = [{ value: REVIEW_GRADE.AGAIN, label: 'De novo' }, { value: REVIEW_GRADE.HARD, label: 'Difícil' }, { value: REVIEW_GRADE.GOOD, label: 'Lembrei' }, { value: REVIEW_GRADE.EASY, label: 'Fácil' }]
export type ReviewMode = 'flashcard' | 'cloze'
export type ReviewAnswer = { quality: number; practice?: { practiceMode: 'typing' | 'multiple_choice'; practiceOutcome: 'correct' | 'wrong' } }
/** `next` waits under the current card, already drawn; `leaving` was answered and is on its way out. */
export type ReviewCardState = 'next' | 'active' | 'leaving'

type Props = {
  card: DueCard
  /** Other phrases of the pack, for the word bank of "Completar frase". */
  pool: string[]
  state: ReviewCardState
  /** Whether it came up from the pile, and not with the page. */
  risen: boolean
  mode: ReviewMode
  clozeFormat: 'pick' | 'write'
  ready: boolean
  firstDay: boolean
  error: string
  onMode: (mode: ReviewMode) => void
  onRate: (answer: ReviewAnswer) => boolean
  onGone: (card: DueCard) => void
}

const sameWord = (typed: string | null | undefined, answer: string) => (typed ?? '').trim().replace(/[’`]/g, "'").toLowerCase() === answer.replace(/[’`]/g, "'").toLowerCase()
const phraseSize = (text: string) => text.length > 64 ? 'long' : text.length > 30 ? 'medium' : undefined
/** A second touch this soon belongs to the same tap: the grades land where the button was. */
const SAME_TAP = 160

/**
 * One phrase of the review. The answer and the four grades are in the page from the start, invisible, so showing them is
 * one attribute: nothing is built, measured or pushed around when the learner taps, and the motion is all CSS
 * (transform and opacity) that runs off the main thread.
 */
export default function ReviewCard({ card, pool, state, risen, mode, clozeFormat, ready, firstDay, error, onMode, onRate, onGone }: Props) {
  const active = state === 'active'
  const [revealed, setRevealed] = useState(false)
  const [selected, setSelected] = useState<Array<string | null>>([])
  const [activeGap, setActiveGap] = useState(0)
  const [outcome, setOutcome] = useState<PracticeOutcome | null>(null)
  const [chosen, setChosen] = useState<number | null>(null)
  const root = useRef<HTMLElement>(null), slot = useRef<HTMLDivElement>(null), answerBox = useRef<HTMLDivElement>(null)
  const touchedAt = useRef(0)

  const english = card.cards.english_phrase || '', portuguese = card.cards.portuguese_translation || ''
  // Built once per card: saving the previous answer refreshes the server props, and the word bank
  // must not reshuffle under the student's finger while they are answering.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const challenge = useMemo(() => buildClozeChallenge(english, pool), [english])
  const isCloze = mode === 'cloze' && Boolean(challenge)
  const isWrite = isCloze && clozeFormat === 'write'
  const allGapsFilled = Boolean(challenge?.answers.every((_, index) => selected[index]?.trim()))
  const fellForTrap = Boolean(challenge && !isWrite && selected.some(word => word && challenge.traps.includes(word)))
  const typedWrong = isWrite && challenge ? challenge.answers.map((answer, index) => ({ answer, typed: selected[index]?.trim() || '' })).filter(item => !sameWord(item.typed, item.answer)) : []
  const intervals = useMemo(() => GRADES.map(grade => formatMinutesEstimate(scheduleReview(grade.value, toSchedulingState(card)).intervalMinutes)), [card])

  // Where the button stands, seen from the answer, is known before the tap and only read again if the card changes size.
  useLayoutEffect(() => {
    const element = root.current, box = answerBox.current, area = slot.current
    if (!element || !box || !area) return
    const top = (node: HTMLElement | null): number => node && node !== element ? node.offsetTop + top(node.offsetParent as HTMLElement | null) : 0
    const place = () => {
      const button = area.querySelector<HTMLElement>('.gm-review-reveal')
      if (!button?.offsetHeight || !box.offsetHeight) return
      element.style.setProperty('--rv-dy', `${top(button) - top(box)}px`)
      element.style.setProperty('--rv-sy', String(button.offsetHeight / box.offsetHeight))
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(element); observer.observe(box)
    return () => observer.disconnect()
  }, [isCloze])

  function reveal() {
    if (!active || revealed || !ready) return
    setRevealed(true)
  }
  function confirmCloze() {
    if (!active || !challenge || !allGapsFilled || !ready || revealed) return
    const right = challenge.answers.every((answer, index) => isWrite ? sameWord(selected[index], answer) : selected[index] === answer)
    const sheet = root.current?.querySelector('.gm-review-card')
    if (right) feedback.success(sheet, { hold: 1.4 })
    else if (fellForTrap) feedback.error(sheet, { hold: 1.4 })
    else feedback.almost(sheet, { hold: 1.4 })
    setOutcome(right ? 'correct' : 'wrong')
    setRevealed(true)
  }
  function rate(quality: number) {
    if (!active || !revealed || !ready || !isGradeAllowedAfterPractice(quality, outcome)) return
    const practice = isCloze && (outcome === 'correct' || outcome === 'wrong') ? { practiceMode: isWrite ? 'typing' as const : 'multiple_choice' as const, practiceOutcome: outcome } : undefined
    if (onRate({ quality, practice })) setChosen(quality)
  }
  function typeWord(index: number, value: string) {
    if (!challenge || revealed || !ready) return
    setSelected(challenge.answers.map((_, gap) => gap === index ? value : selected[gap] ?? null))
    setActiveGap(index)
  }
  function chooseWord(option: string) {
    if (!challenge || revealed || !ready) return
    // A word can move between gaps, so mistakes remain easy to correct.
    const next = challenge.answers.map((_, index) => index === activeGap ? option : selected[index] === option ? null : selected[index] ?? null)
    setSelected(next)
    const nextGap = next.findIndex((word, index) => index > activeGap && !word)
    const firstEmpty = next.findIndex(word => !word)
    setActiveGap(nextGap >= 0 ? nextGap : firstEmpty >= 0 ? firstEmpty : activeGap)
  }

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || event.target instanceof HTMLElement && event.target.closest('input,textarea,select,button,a,[contenteditable="true"],[role="dialog"]')) return
    if (event.code === 'Space' && !revealed && !isCloze) { event.preventDefault(); reveal() }
    const grade = GRADES[Number(event.key) - 1]
    if (revealed && grade) { event.preventDefault(); rate(grade.value) }
  })
  useEffect(() => {
    if (!active) return
    const listener = (event: KeyboardEvent) => onKey(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [active])

  const gone = useEffectEvent(() => onGone(card))
  useEffect(() => {
    if (state !== 'leaving') return
    // The card is out of the way long before this; the timer only clears it from the page.
    const timer = window.setTimeout(gone, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 520)
    return () => window.clearTimeout(timer)
  }, [state])

  const tag = card.isNew ? 'Nova descoberta' : getCardReasonLabel(card.selectionTag as CardReasonTag) || card.selectionTag || 'Hora de relembrar'
  const firstSight = firstDay && card.isNew
  const pieces = portuguese.trim().split(/(\s+)/)

  return <section ref={root} className="gm-review-exercise rv-card" data-state={state} data-risen={risen || undefined} data-revealed={revealed || undefined} data-cloze={isCloze || undefined}
    data-side={state === 'leaving' ? (chosen ?? 0) >= REVIEW_GRADE.GOOD ? 'right' : 'left' : undefined} aria-label={active ? 'Exercício de revisão' : undefined} aria-hidden={active ? undefined : true} inert={!active}>
    {challenge ? <div className="gm-tabs" role="group" aria-label="Formato da revisão">
      <button type="button" aria-pressed={!isCloze} disabled={revealed} onClick={() => onMode('flashcard')}>Flashcard</button>
      <button type="button" aria-pressed={isCloze} disabled={revealed} onClick={() => onMode('cloze')}>Completar frase</button>
    </div> : null}
    <div className="gm-review-card">
      <div className="gm-review-meta"><span className="gm-tag" data-tone={card.isNew ? 'new' : 'review'}>{tag}</span>{(!isCloze || revealed) && <AudioButton url={card.cards.audio_url} fallbackText={card.cards.english_phrase} autoPlay={false} className="gm-audio" />}</div>
      {isCloze && challenge ? <>
        <p className="gm-prompt-label">{isWrite ? 'Escreva o que falta na frase' : 'Complete a frase original'}</p>
        <p className="gm-review-hint">{portuguese}</p>
        <h2 className="gm-prompt gm-cloze" data-size={phraseSize(english)} lang="en" aria-live="polite" aria-atomic="true">{challenge.answers.map((answer, index) => <Fragment key={index}>
          {challenge.segments[index]}
          {revealed ? <span className="gm-blank">{answer}</span> : isWrite ? <label htmlFor={`gc-write-${index}`} className="gm-blank" data-filled={selected[index]?.trim() ? true : undefined}>{selected[index]?.trim() || '____'}</label> : <button type="button" className="gm-blank" aria-label={`Lacuna ${index + 1} de ${challenge.answers.length}: ${selected[index] || 'vazia'}`} aria-pressed={activeGap === index} disabled={!ready} onClick={() => setActiveGap(index)}>{selected[index] || '____'}</button>}
        </Fragment>)}{challenge.segments[challenge.answers.length]}</h2>
        {revealed ? <div className="gc-feedback" data-tone={outcome === 'correct' ? 'correct' : 'wrong'} aria-live="polite">
          <span className="gc-feedback-coin" aria-hidden="true">{outcome === 'correct' ? <Check size={18} strokeWidth={2.2} /> : <RotateCcw size={17} strokeWidth={2} />}</span>
          <p><strong>{outcome === 'correct' ? isWrite ? 'Escreveu certinho!' : 'Muito bem!' : fellForTrap ? 'Era casca de banana.' : 'Quase lá.'}</strong>{outcome === 'correct' ? 'Você completou a frase. Agora diga quando ela deve voltar.' : typedWrong.length ? `Você escreveu ${typedWrong.map(item => `“${item.typed}”, o certo é “${item.answer}”`).join('; ')}. Escolha “De novo” pra treinar outra vez.` : fellForTrap ? 'A palavra parecia certa, mas não é. A frase corrigida está acima. Escolha “De novo” pra treinar outra vez.' : 'Confira a frase corrigida acima. Escolha “De novo” para praticá-la outra vez.'}</p>
        </div> : <div className="gc-tray" data-format={clozeFormat}>
          <div className="gc-tray-head">
            <span className="gc-tray-label">{isWrite ? 'Escreva a palavra' : allGapsFilled ? 'Tudo preenchido' : 'Escolha a palavra'}</span>
            <span className="gc-tray-count">{isWrite ? challenge.answers.length === 1 ? 'Sem opções' : `${challenge.answers.length} lacunas` : `Lacuna ${activeGap + 1} de ${challenge.answers.length}`}</span>
          </div>
          {isWrite ? <div className="gc-write">{challenge.answers.map((answer, index) => <label key={index} className="gc-write-field">
            <span className="gc-key" aria-hidden="true"><PenLine size={16} strokeWidth={1.75} /></span>
            <input id={active ? `gc-write-${index}` : undefined} type="text" lang="en" inputMode="text" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint={index === challenge.answers.length - 1 ? 'done' : 'next'}
              aria-label={`Lacuna ${index + 1} de ${challenge.answers.length}`} placeholder={`${answer[0]}${' _'.repeat(Math.max(0, answer.length - 1))}`} value={selected[index] ?? ''} disabled={!ready}
              onChange={event => typeWord(index, event.target.value)}
              onKeyDown={event => { if (event.key !== 'Enter') return; event.preventDefault(); const next = document.getElementById(`gc-write-${index + 1}`); if (next) next.focus(); else confirmCloze() }} />
          </label>)}</div> : <div className="gm-chips gc-chips" role="group" aria-label={`Palavras para a lacuna ${activeGap + 1}`}>{challenge.options.map(option => <button key={option} type="button" lang="en" aria-pressed={selected.includes(option)} disabled={!ready} onClick={() => chooseWord(option)}>{selected.includes(option) ? <span className="gc-key" aria-hidden="true"><Check size={15} strokeWidth={2.2} /></span> : null}<span>{option}</span></button>)}</div>}
          <p className="gm-review-instruction" aria-live="polite">{isWrite ? 'A dica mostra a primeira letra e o tamanho. Maiúsculas não contam.' : allGapsFilled ? 'Toque numa lacuna para trocar a palavra ou confirme sua resposta.' : 'Cuidado: tem palavra parecida de propósito.'}</p>
        </div>}
      </> : <div className="rv-face">
        <p className="gm-prompt-label">Como você diria em português?</p>
        <h2 className="gm-prompt" data-size={phraseSize(english)} lang="en">{english}</h2>
        <div ref={answerBox} className="rv-answer" data-size={phraseSize(portuguese)}>
          <p className="rv-wait" aria-hidden={revealed || undefined}>{firstSight ? 'É a primeira vez que você vê esta frase. Ouça e tente adivinhar.' : 'Tente lembrar antes de revelar. Sem pressa.'}</p>
          <span className="rv-sheet" aria-hidden="true" />
          <p className="rv-words" lang="pt-BR" aria-hidden="true">{pieces.map((piece, index) => piece.trim() ? <span key={index} style={{ '--w': index * Math.min(.15, 1 / Math.max(1, pieces.length - 1)) } as CSSProperties}>{piece}</span> : piece)}</p>
          <p className="sr-only" lang="pt-BR" aria-live="polite">{revealed ? portuguese : ''}</p>
        </div>
      </div>}
    </div>
    <div className="gm-review-response rv-foot">
      {firstSight && !isCloze ? <p className="rv-tip" aria-hidden={!revealed || undefined}>Quanto mais difícil, mais cedo ela volta.</p> : null}
      <div ref={slot} className="rv-slot" onPointerDown={event => { touchedAt.current = event.pointerType === 'touch' && !revealed ? event.timeStamp : touchedAt.current }}>
        {isCloze ? revealed ? null : <button type="button" className="g-pill gm-review-reveal" disabled={!ready || !allGapsFilled} onClick={confirmCloze}>Confirmar resposta <ArrowRight size={18} aria-hidden="true" /></button>
          : <button type="button" className="g-pill gm-review-reveal" disabled={!ready} inert={revealed} onClick={reveal}>Mostrar resposta <ArrowRight size={18} aria-hidden="true" /></button>}
        {!isCloze || revealed ? <div className="gm-grades" inert={!revealed} aria-hidden={!revealed || undefined}>{GRADES.map((grade, index) => <button key={grade.value} type="button" disabled={!ready || !isGradeAllowedAfterPractice(grade.value, outcome)}
          onClick={event => { if (touchedAt.current && event.timeStamp - touchedAt.current < SAME_TAP) return; rate(grade.value) }} data-grade={index} data-chosen={chosen === grade.value || undefined}><strong>{grade.label}</strong><span>{intervals[index]}</span><kbd aria-hidden="true">{index + 1}</kbd></button>)}</div> : null}
      </div>
      {error && active ? <div className="gm-review-error" role="alert"><p>{error}</p><button type="button" className="gm-link" onClick={() => window.location.reload()}>Recarregar</button></div> : null}
    </div>
  </section>
}
