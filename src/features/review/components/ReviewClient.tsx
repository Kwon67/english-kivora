'use client'

import Display from '@/components/ui/Display'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Check, PenLine, Plus, RotateCcw, X } from 'lucide-react'
import { submitCardReview } from '@/app/actions'
import { scheduleReview, toSchedulingState, formatMinutesEstimate } from '../lib/learningSteps'
import { REVIEW_GRADE } from '../lib/reviewGrades'
import type { DueCard } from './GuidedReviewClient'
import ReviewRest, { type ReviewRestProps } from './ReviewRest'
import { getCardReasonLabel, type CardReasonTag } from '@/features/learning/lib/cardIntelligence'
import ProductMotion from '@/features/words/ProductMotion'
import PracticeRoutes from '@/components/learning/PracticeRoutes'
import AudioButton from '@/components/ui/AudioButton'
import { buildClozeChallenge } from '../lib/clozeChallenge'
import { isGradeAllowedAfterPractice, type PracticeOutcome } from '../lib/practiceOutcome'
import type { Card } from '@/types/database.types'
import { parseReviewRecovery, reconcileReviewRecovery, type PendingReview } from '../lib/reviewRecovery'
import { nextLapseCount } from '../lib/leech'
import { createReviewSaveQueue } from '../lib/reviewSaveQueue'
import { recordReturn, type ReviewReturn } from '../lib/returnBuckets'
import ReturnTimeline from './ReturnTimeline'
import { feedback } from '@/lib/feedback'
import LessonSong from '@/components/song/LessonSong'
import { recordAnswer, reviewSong, type Answered } from '@/lib/sound/song'
export type { DueCard } from './GuidedReviewClient'
const STORAGE = 'kivora-focused-review-v2'
const grades = [{ value: REVIEW_GRADE.AGAIN, label: 'De novo' }, { value: REVIEW_GRADE.HARD, label: 'Difícil' }, { value: REVIEW_GRADE.GOOD, label: 'Lembrei' }, { value: REVIEW_GRADE.EASY, label: 'Fácil' }]
type Props = { userId?: string; initialDueCards: DueCard[]; initialStats: { newCards: number; learning: number; review: number; sessionLimit: number }; packCardsByPackId: Record<string, Card[]>; sessionTitle?: string; disableStoredSessionRestore?: boolean; initialLoadStatus?: 'ok' | 'timeout' | 'error'; loadErrorMessage?: string; rest?: ReviewRestProps }
export default function ReviewClient({ userId, initialDueCards, initialStats, packCardsByPackId, initialLoadStatus = 'ok', disableStoredSessionRestore = false, sessionTitle, rest: currentRest }: Props) {
  // Each saved answer refreshes the server props; the session keeps the step it was opened for.
  const [rest] = useState(currentRest)
  const storageKey = userId ? `${STORAGE}:${userId}` : null
  const [queue, setQueue] = useState(initialDueCards), [revealed, setRevealed] = useState(false)
  const [completed, setCompleted] = useState(0), [saving, setSaving] = useState(false), [error, setError] = useState('')
  // Holds the exercise at its height while the answer shows, so the page does not shrink and pull the view.
  const [heldHeight, setHeldHeight] = useState<number | null>(null)
  const exercise = useRef<HTMLElement>(null)
  const saves = useRef<ReturnType<typeof createReviewSaveQueue> | null>(null)
  if (!saves.current) saves.current = createReviewSaveQueue({ onChange: count => setSaving(count > 0), onError: () => setError('Uma resposta não foi salva. Recarregue para conferir o que ficou guardado.') })
  const [ready, setReady] = useState(false)
  const [pending, setPending] = useState<PendingReview[]>([])
  const [mode, setMode] = useState<'flashcard' | 'cloze'>('flashcard')
  const [selected, setSelected] = useState<Array<string | null>>([])
  const [activeGap, setActiveGap] = useState(0)
  const [outcome, setOutcome] = useState<PracticeOutcome | null>(null)
  // When each answered phrase comes back, for the picture at the end of the session.
  const [returns, setReturns] = useState<ReviewReturn[]>([])
  const [answered, setAnswered] = useState<Answered[]>([])
  const song = useMemo(() => reviewSong(answered), [answered])
  const reviewRoot = useRef<HTMLDivElement>(null)
  const restored = useRef(false)
  const lock = useRef(false), revealButton = useRef<HTMLButtonElement>(null)
  const active = queue[0], total = completed + queue.length + pending.length
  const pool = active ? [...(packCardsByPackId[active.pack_id] ?? []), ...initialDueCards.map(item => item.cards)].filter(card => card.id !== active.card_id).map(card => card.english_phrase || card.en || '').filter(Boolean) : []
  const activeId = active?.card_id, activePhrase = active?.cards.english_phrase || ''
  // Built once per card: saving the previous answer refreshes the server props, and the word bank
  // must not reshuffle under the student's finger while they are answering.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const challenge = useMemo(() => activeId ? buildClozeChallenge(activePhrase, pool) : null, [activeId, activePhrase])
  const isCloze = mode === 'cloze' && Boolean(challenge)
  // Completar frase alternates: two cards with words to pick (banana peels among them), then one to write.
  const clozeFormat: 'pick' | 'write' = completed % 3 === 2 ? 'write' : 'pick'
  const isWrite = isCloze && clozeFormat === 'write'
  const allGapsFilled = Boolean(challenge?.answers.every((_, index) => selected[index]?.trim()))
  const sameWord = (typed: string | null | undefined, answer: string) => (typed ?? '').trim().replace(/[’`]/g, "'").toLowerCase() === answer.replace(/[’`]/g, "'").toLowerCase()
  const fellForTrap = Boolean(challenge && !isWrite && selected.some(word => word && challenge.traps.includes(word)))
  const typedWrong = isWrite && challenge ? challenge.answers.map((answer, index) => ({ answer, typed: selected[index]?.trim() || '' })).filter(item => !sameWord(item.typed, item.answer)) : []
  function confirmCloze() {
    if (!challenge || !allGapsFilled || !ready || revealed) return
    const right = challenge.answers.every((answer, index) => isWrite ? sameWord(selected[index], answer) : selected[index] === answer)
    setOutcome(right ? 'correct' : 'wrong')
    const sheet = exercise.current?.querySelector('.gm-review-card')
    if (right) feedback.success(sheet, { hold: 1.4 })
    else if (fellForTrap) feedback.error(sheet, { hold: 1.4 })
    else feedback.almost(sheet, { hold: 1.4 })
    holdPlace()
    setRevealed(true)
  }
  function holdPlace() {
    if (exercise.current) setHeldHeight(exercise.current.offsetHeight)
  }
  function typeWord(index: number, value: string) {
    if (!challenge || revealed || !ready) return
    setSelected(challenge.answers.map((_, gap) => gap === index ? value : selected[gap] ?? null))
    setActiveGap(index)
  }
  useGSAP(() => {
    if (!revealed || !reviewRoot.current) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const answer = reviewRoot.current?.querySelector('.gm-review-answer p')
      if (answer) gsap.from(answer, { y: 18, opacity: 0, duration: .48, ease: 'power3.out', clearProps: 'transform,opacity' })
      gsap.from('.gm-grades > button', { y: 22, opacity: 0, stagger: .055, duration: .44, ease: 'power3.out', clearProps: 'transform,opacity' })
    })
    return () => media.revert()
  }, { scope: reviewRoot, dependencies: [revealed, active?.card_id], revertOnUpdate: true })

  function chooseWord(option: string) {
    if (!challenge || revealed || !ready) return
    // A word can move between gaps, so mistakes remain easy to correct.
    const next = challenge.answers.map((_, index) => index === activeGap ? option : selected[index] === option ? null : selected[index] ?? null)
    setSelected(next)
    const nextGap = next.findIndex((word, index) => index > activeGap && !word)
    const firstEmpty = next.findIndex(word => !word)
    setActiveGap(nextGap >= 0 ? nextGap : firstEmpty >= 0 ? firstEmpty : activeGap)
  }
  useEffect(() => {
    if (restored.current) return
    restored.current = true
    if (!disableStoredSessionRestore && storageKey) try {
      const saved = parseReviewRecovery(sessionStorage.getItem(storageKey))
      if (saved) {
        const recovered = reconcileReviewRecovery(saved, initialDueCards, Date.now(), initialStats.sessionLimit, initialLoadStatus === 'ok')
        setQueue(recovered.queue); setPending(recovered.pending); setCompleted(recovered.completed)
      }
    } catch { /* A blocked storage area does not prevent reviewing. */ }
    setReady(true)
  }, [disableStoredSessionRestore, initialDueCards, initialLoadStatus, initialStats.sessionLimit, storageKey])
  useEffect(() => {
    // A draft kept from before would bring back phrases the guide already moved on from.
    if (rest?.firstDay && storageKey) try { sessionStorage.removeItem(storageKey) } catch { /* Optional storage. */ }
  }, [rest?.firstDay, storageKey])
  useEffect(() => {
    if (!ready || disableStoredSessionRestore || !storageKey) return
    try {
      if (queue.length || pending.length) sessionStorage.setItem(storageKey, JSON.stringify({ version: 2, at: Date.now(), queue, pending, completed }))
      else sessionStorage.removeItem(storageKey)
    } catch { /* Server confirmation remains the source of truth. */ }
  }, [ready, disableStoredSessionRestore, storageKey, queue, pending, completed])
  useEffect(() => {
    if (!saving) return
    const prevent = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', prevent)
    return () => window.removeEventListener('beforeunload', prevent)
  }, [saving])
  useEffect(() => {
    if (!pending.length) return
    const earliest = Math.min(...pending.map(item => item.dueAt))
    const timer = window.setTimeout(() => {
      const now = Date.now()
      const due = pending.filter(item => item.dueAt <= now)
      if (!due.length) return
      const ids = new Set(due.map(item => item.card.card_id))
      setPending(current => current.filter(item => !ids.has(item.card.card_id)))
      setQueue(current => [...current, ...due.filter(item => !current.some(card => card.card_id === item.card.card_id)).map(item => item.card)])
    }, Math.min(Math.max(0, earliest - Date.now()), 2147483647))
    return () => window.clearTimeout(timer)
  }, [pending])
  function rate(quality: number) {
    if (!active || !revealed || lock.current || !ready || !isGradeAllowedAfterPractice(quality, outcome)) return
    lock.current = true; setError('')
    // Quem já respondeu já ouviu se acertou; aqui a nota só marca o toque.
    if (outcome) feedback.click()
    else feedback.recall(quality > REVIEW_GRADE.AGAIN, quality >= REVIEW_GRADE.GOOD, document.querySelector('.gm-session-count'))
    setAnswered(current => recordAnswer(current, active.card_id, quality > REVIEW_GRADE.AGAIN && outcome !== 'wrong'))
    // The next card shows at once; the answer is saved in the background, in order.
    const answered = active
    const practice = isCloze && (outcome === 'correct' || outcome === 'wrong') ? { practiceMode: isWrite ? 'typing' as const : 'multiple_choice' as const, practiceOutcome: outcome } : {}
    void saves.current?.enqueue(() => submitCardReview({ cardId: answered.card_id, packId: answered.pack_id, quality, expectedTotalReviews: answered.total_reviews || 0, ...practice }))
    const scheduled = scheduleReview(quality, toSchedulingState(answered))
    // On the first day the guide brings the phrases back, after the round; they don't return on their own here.
    if (scheduled.learningStep !== null && !rest?.firstDay) {
      const card: DueCard = { ...answered, isNew: false, learning_step: scheduled.learningStep,
        interval_days: scheduled.intervalDays, ease_factor: scheduled.easeFactor,
        repetitions: scheduled.repetitions, lapses: nextLapseCount(quality, answered.lapses ?? 0, (answered.repetitions ?? 0) > 0),
        total_reviews: (answered.total_reviews ?? 0) + 1,
        selectionTag: 'Hora de relembrar', selectionReason: 'Esta frase voltou para consolidar o que você acabou de praticar.' }
      setPending(current => [...current.filter(item => item.card.card_id !== card.card_id), { card, dueAt: Date.now() + scheduled.intervalMinutes * 60_000 }])
    }
    setReturns(current => recordReturn(current, { cardId: answered.card_id, phrase: answered.cards.english_phrase || '', minutes: scheduled.intervalMinutes }))
    const next = queue.slice(1), count = completed + 1
    setQueue(next); setCompleted(count); setRevealed(false); setSelected([]); setActiveGap(0); setOutcome(null)
    if (!next.length) void saves.current?.flush().then(() => fetch('/api/streak/update', { method: 'POST' })).catch(() => undefined)
    requestAnimationFrame(() => {
      setHeldHeight(null)
      // The page stays where the student is; focus moves without scrolling.
      const write = document.getElementById('gc-write-0')
      ;(write ?? revealButton.current)?.focus({ preventScroll: true })
      lock.current = false
    })
  }
  // No primeiro dia a tela seguinte é do guia, sem a música: o motivo do Kivora toca na palavra marcada do título dele.
  const handedOver = !active && !pending.length && completed > 0 && Boolean(rest?.firstDay)
  useEffect(() => {
    if (!handedOver) return
    const timer = window.setTimeout(() => feedback.finale(document.querySelector('.gm .gm-display em')), 450)
    return () => window.clearTimeout(timer)
  }, [handedOver])
  // Key events share the same synchronous lock as clicks.
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || event.target instanceof HTMLElement && event.target.closest('input,textarea,select,button,a,[contenteditable="true"],[role="dialog"]')) return
      if (event.code === 'Space' && active && !revealed && !isCloze) { event.preventDefault(); holdPlace(); setRevealed(true) }
      const grade = grades[Number(event.key) - 1]
      if (revealed && grade) { event.preventDefault(); rate(grade.value) }
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  })
  if (initialLoadStatus !== 'ok' && !active) return <div className="gm" data-granola="review">
    <header>
      <p className="gm-eyebrow">Revisão</p>
      <Display>Não abriu <em>agora.</em></Display>
      <p className="gm-sub">Não foi possível carregar sua fila. Tente de novo em instantes.</p>
      <div className="gm-actions"><button type="button" className="g-pill" onClick={() => window.location.reload()}>Tentar novamente <RotateCcw size={16} aria-hidden="true" /></button><Link href="/library" className="gm-link">Abrir coleção</Link></div>
    </header>
  </div>
  if (!active && rest && !pending.length && (rest.firstDay || !completed)) return <ReviewRest {...rest} completed={completed} saving={saving} />
  if (!active && pending.length) return <div className="gm" data-granola="review">
    <header role="status">
      <p className="gm-eyebrow">Pausa para fixar</p>
      <Display>Mais uma chance <em>em instantes.</em></Display>
      <p className="gm-sub">A próxima volta às {new Date(Math.min(...pending.map(item => item.dueAt))).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}, sozinha, enquanto esta página estiver aberta.</p>
      <div className="gm-actions"><Link href="/library" className="gm-link">Abrir coleção <ArrowRight size={16} aria-hidden="true" /></Link></div>
    </header>
    <PracticeRoutes />
  </div>
  if (!active) return <div className="gm" data-granola="review">
    <LessonSong steps={song} />
    <header>
      <p className="gm-eyebrow">{completed ? 'Sessão concluída' : 'Revisão em dia'}</p>
      <Display>{completed ? <>Bom <em>trabalho.</em></> : <>Tudo <em>em dia.</em></>}</Display>
      <p className="gm-sub">{completed ? `${completed} ${completed === 1 ? 'resposta salva' : 'respostas salvas'}. As próximas voltam no momento certo.` : 'Nada esperando por você agora. Que tal usar o inglês numa situação nova?'}</p>
      <div className="gm-actions">
        <Link href="/today" className="g-pill">Praticar em contexto <ArrowUpRight size={17} aria-hidden="true" /></Link>
        {completed > 0 ? <button type="button" className="gm-link" onClick={() => window.location.reload()}>Ver próximas revisões</button> : <Link href="/library" className="gm-link">Abrir coleção</Link>}
      </div>
    </header>
    {returns.length > 0 ? <ReturnTimeline returns={returns} /> : null}
    <PracticeRoutes />
  </div>
  const firstSight = Boolean(rest?.firstDay && active.isNew)
  const tag = active.isNew ? 'Nova descoberta' : getCardReasonLabel(active.selectionTag as CardReasonTag) || active.selectionTag || 'Hora de relembrar'
  return <div ref={reviewRoot} className="gm gm-review" data-testid="review-page" data-granola="review">
    <div className="gm-session">
      <div className="gm-session-top">
        <p className="gm-eyebrow">{sessionTitle || 'Revisão de hoje'}</p>
        <div className="gm-session-tools">
          <span className="gm-session-count" aria-live="polite"><strong key={completed}>{completed}</strong> de {total}</span>
          <Link href="/library" className="gm-icon-button" aria-label="Pausar revisão"><X size={18} aria-hidden="true" /></Link>
        </div>
      </div>
      <div className="gm-meter" role="progressbar" aria-label="Revisão diária" aria-valuenow={completed} aria-valuemin={0} aria-valuemax={total}><span style={{ transform: `scaleX(${total ? completed / total : 0})` }} /></div>
    </div>
    <div className="k-pile">
    {queue.length > 1 ? <span key={`near-${completed}`} className="k-pile-sheet" data-depth="1" aria-hidden="true" /> : null}
    {queue.length > 2 ? <span key={`far-${completed}`} className="k-pile-sheet" data-depth="2" aria-hidden="true" /> : null}
    <section ref={exercise} className="gm-review-exercise" aria-label="Exercício de revisão" style={heldHeight ? { minHeight: heldHeight } : undefined}>
      {challenge && <div className="gm-tabs" role="group" aria-label="Formato da revisão">
        <button type="button" aria-pressed={!isCloze} disabled={revealed} onClick={() => setMode('flashcard')}>Flashcard</button>
        <button type="button" aria-pressed={isCloze} disabled={revealed || !challenge} onClick={() => setMode('cloze')}>Completar frase</button>
      </div>}
      <ProductMotion motionKey={`${active.card_id}-${isCloze}`} className="gm-review-card" subtle>
        <div className="gm-review-meta"><span className="gm-tag" data-tone={active.isNew ? 'new' : 'review'}>{tag}</span>{(!isCloze || revealed) && <AudioButton url={active.cards.audio_url} fallbackText={active.cards.english_phrase} autoPlay={false} className="gm-audio" />}</div>
        {isCloze && challenge ? <>
          <p className="gm-prompt-label">{isWrite ? 'Escreva o que falta na frase' : 'Complete a frase original'}</p>
          <p className="gm-review-hint">{active.cards.portuguese_translation}</p>
          <h2 className="gm-prompt gm-cloze" lang="en" aria-live="polite" aria-atomic="true">{challenge.answers.map((answer, index) => <Fragment key={index}>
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
              <input id={`gc-write-${index}`} type="text" lang="en" inputMode="text" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint={index === challenge.answers.length - 1 ? 'done' : 'next'}
                aria-label={`Lacuna ${index + 1} de ${challenge.answers.length}`} placeholder={`${answer[0]}${' _'.repeat(Math.max(0, answer.length - 1))}`} value={selected[index] ?? ''} disabled={!ready}
                onChange={event => typeWord(index, event.target.value)}
                onKeyDown={event => { if (event.key !== 'Enter') return; event.preventDefault(); const next = document.getElementById(`gc-write-${index + 1}`); if (next) next.focus(); else confirmCloze() }} />
            </label>)}</div> : <div className="gm-chips gc-chips" role="group" aria-label={`Palavras para a lacuna ${activeGap + 1}`}>{challenge.options.map(option => <button key={option} type="button" lang="en" aria-pressed={selected.includes(option)} disabled={!ready} onClick={() => chooseWord(option)}>{selected.includes(option) ? <span className="gc-key" aria-hidden="true"><Check size={15} strokeWidth={2.2} /></span> : null}<span>{option}</span></button>)}</div>}
            <p className="gm-review-instruction" aria-live="polite">{isWrite ? 'A dica mostra a primeira letra e o tamanho. Maiúsculas não contam.' : allGapsFilled ? 'Toque numa lacuna para trocar a palavra ou confirme sua resposta.' : 'Cuidado: tem palavra parecida de propósito.'}</p>
          </div>}
        </> : <>
          <p className="gm-prompt-label">Como você diria em português?</p>
          <h2 className="gm-prompt" lang="en">{active.cards.english_phrase}</h2>
          <div className="gm-review-answer" aria-live="polite">{revealed && <p>{active.cards.portuguese_translation}</p>}</div>
          <p className="gm-review-instruction">{firstSight ? revealed ? 'Diga como foi. Quanto mais difícil, mais cedo ela volta.' : 'Ouça e tente adivinhar. É a primeira vez que você vê esta frase.' : revealed ? 'Avalie sua lembrança com sinceridade. O intervalo se adapta a você.' : 'Tente lembrar antes de revelar. Sem pressa.'}</p>
        </>}
      </ProductMotion>
      <div className="gm-review-response">
        {revealed ? <>
          <div className="gm-grades">{grades.map((grade, index) => <button key={grade.value} type="button" disabled={!ready || !isGradeAllowedAfterPractice(grade.value, outcome)} onClick={() => rate(grade.value)} data-grade={index}><strong>{grade.label}</strong><span>{formatMinutesEstimate(scheduleReview(grade.value, toSchedulingState(active)).intervalMinutes)}</span><kbd aria-hidden="true">{index + 1}</kbd></button>)}</div>
          <p className="gm-review-save" role="status">Sua resposta define quando esta palavra volta.</p>
        </> : isCloze && challenge ? <button ref={revealButton} type="button" className="g-pill gm-review-reveal" disabled={!ready || !allGapsFilled} onClick={confirmCloze}>Confirmar resposta <ArrowRight size={18} aria-hidden="true" /></button> : <button ref={revealButton} type="button" className="g-pill gm-review-reveal" disabled={!ready} onClick={() => { holdPlace(); setRevealed(true) }}>Mostrar resposta <ArrowRight size={18} aria-hidden="true" /></button>}
        {error && <div className="gm-review-error" role="alert"><p>{error}</p><button type="button" className="gm-link" onClick={() => window.location.reload()}>Recarregar</button></div>}
      </div>
    </section>
    </div>
    <div className="gm-folds">
      <details className="gm-fold"><summary>Por que esta frase?</summary><p className="gm-fold-body">{active.selectionReason || 'Ela faz parte da sua fila de hoje. A repetição espaçada combina seu histórico com a dificuldade que você informa para calcular o próximo intervalo.'}</p></details>
      <PracticeRoutes collapsible />
    </div>
    <nav className="gm-foot" aria-label="Atalhos da revisão">
      <Link href="/today" className="gm-link">Prática de hoje</Link>
      <Link href="/review?mode=guided" className="gm-link">Prática guiada <ArrowRight size={14} aria-hidden="true" /></Link>
      <Link href="/add" className="gm-link"><Plus size={14} aria-hidden="true" /> Adicionar palavra</Link>
    </nav>
  </div>
}
