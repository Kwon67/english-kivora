'use client'

import RootState from '@/components/layout/RootState'
import Display from '@/components/ui/Display'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Plus, RotateCcw, X } from 'lucide-react'
import { submitCardReview } from '@/app/actions'
import { scheduleReview, toSchedulingState } from '../lib/learningSteps'
import type { DueCard } from './GuidedReviewClient'
import ReviewRest, { type ReviewRestProps } from './ReviewRest'
import ReviewCard, { type ReviewAnswer, type ReviewMode } from './ReviewCard'
import { reviewMomentVars } from '../lib/reviewMoments'
import PracticeRoutes from '@/components/learning/PracticeRoutes'
import type { Card } from '@/types/database.types'
import { parseReviewRecovery, reconcileReviewRecovery, type PendingReview } from '../lib/reviewRecovery'
import { nextLapseCount } from '../lib/leech'
import { createReviewSaveQueue } from '../lib/reviewSaveQueue'
import { recordReturn, type ReviewReturn } from '../lib/returnBuckets'
import ReturnTimeline from './ReturnTimeline'
import { feedback } from '@/lib/feedback'
import { placeAtStart } from '@/lib/placeAtStart'
import { useOpenAtTop } from '@/lib/useOpenAtTop'
import LessonSong from '@/components/song/LessonSong'
import { recordAnswer, reviewSong, type Answered } from '@/lib/sound/song'
import { REVIEW_GRADE } from '../lib/reviewGrades'
export type { DueCard } from './GuidedReviewClient'
const STORAGE = 'kivora-focused-review-v2'
/** One appearance of a phrase: the same card coming back later is another turn. */
const turnOf = (card: DueCard) => `${card.card_id}:${card.total_reviews ?? 0}`
type Props = { userId?: string; initialDueCards: DueCard[]; initialStats: { newCards: number; learning: number; review: number; sessionLimit: number }; packCardsByPackId: Record<string, Card[]>; sessionTitle?: string; disableStoredSessionRestore?: boolean; initialLoadStatus?: 'ok' | 'timeout' | 'error'; loadErrorMessage?: string; rest?: ReviewRestProps }
export default function ReviewClient({ userId, initialDueCards, initialStats, packCardsByPackId, initialLoadStatus = 'ok', disableStoredSessionRestore = false, sessionTitle, rest: currentRest }: Props) {
  // Each saved answer refreshes the server props; the session keeps the step it was opened for.
  const [rest] = useState(currentRest)
  const storageKey = userId ? `${STORAGE}:${userId}` : null
  const [queue, setQueue] = useState(initialDueCards)
  const [completed, setCompleted] = useState(0), [saving, setSaving] = useState(false), [error, setError] = useState('')
  const saves = useRef<ReturnType<typeof createReviewSaveQueue> | null>(null)
  if (!saves.current) saves.current = createReviewSaveQueue({ onChange: count => setSaving(count > 0), onError: () => setError('Uma resposta não foi salva. Recarregue para conferir o que ficou guardado.') })
  const [ready, setReady] = useState(false)
  const [pending, setPending] = useState<PendingReview[]>([])
  const [mode, setMode] = useState<ReviewMode>('flashcard')
  // Answered cards still on their way out, over the next one, which already takes taps.
  const [leaving, setLeaving] = useState<Array<{ card: DueCard; turn: number }>>([])
  // When each answered phrase comes back, for the picture at the end of the session.
  const [returns, setReturns] = useState<ReviewReturn[]>([])
  const [heard, setHeard] = useState<Answered[]>([])
  const song = useMemo(() => reviewSong(heard), [heard])
  const restored = useRef(false)
  const screen = useRef<HTMLDivElement>(null)
  const active = queue[0], total = completed + queue.length + pending.length
  // The words other phrases lend to "Completar frase", per pack; the card itself only reads them once.
  const pools = useMemo(() => {
    const due = initialDueCards.map(item => item.cards)
    return (card: DueCard) => [...(packCardsByPackId[card.pack_id] ?? []), ...due].filter(other => other.id !== card.card_id).map(other => other.english_phrase || other.en || '').filter(Boolean)
  }, [initialDueCards, packCardsByPackId])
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
  const lastRated = useRef('')
  function rate({ quality, practice }: ReviewAnswer) {
    if (!active || !ready || lastRated.current === turnOf(active)) return false
    lastRated.current = turnOf(active); setError('')
    // Quem completou a frase já ouviu se acertou; aqui a nota só marca o toque.
    if (practice) feedback.click()
    else feedback.recall(quality > REVIEW_GRADE.AGAIN, quality >= REVIEW_GRADE.GOOD)
    setHeard(current => recordAnswer(current, active.card_id, quality > REVIEW_GRADE.AGAIN && practice?.practiceOutcome !== 'wrong'))
    // The next card shows at once; the answer is saved in the background, in order.
    const answered = active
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
    setQueue(next); setCompleted(count)
    if (next.length) setLeaving(current => [...current, { card: answered, turn: completed }])
    else void saves.current?.flush().then(() => fetch('/api/streak/update', { method: 'POST' })).catch(() => undefined)
    return true
  }
  // Every phrase starts from the same place. The whole card fits the screen, so this only acts after a phrase so long that
  // it had to be scrolled: the next one is placed at its beginning in the very frame it appears.
  useLayoutEffect(() => {
    if (!lastRated.current || !screen.current) return
    placeAtStart(screen.current)
    // Focus moves with the phrase, without scrolling.
    const card = screen.current.querySelector<HTMLElement>('.rv-card[data-state="active"]')
    ;(card?.querySelector<HTMLElement>('.gc-write-field input') ?? card?.querySelector<HTMLElement>('.gm-review-reveal'))?.focus({ preventScroll: true })
  }, [completed])
  useOpenAtTop(active ? null : pending.length ? 'pause' : 'done')
  // No primeiro dia a tela seguinte é do guia, sem a música: o motivo do Kivora toca na palavra marcada do título dele.
  const handedOver = !active && !pending.length && completed > 0 && Boolean(rest?.firstDay)
  useEffect(() => {
    if (!handedOver) return
    const timer = window.setTimeout(() => feedback.finale(document.querySelector('.gm .gm-display em')), 450)
    return () => window.clearTimeout(timer)
  }, [handedOver])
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
        {rest?.nextLesson ? <Link href={rest.nextLesson.href} prefetch={false} className="g-pill">Começar a lição <ArrowRight size={17} aria-hidden="true" /></Link>
          : rest?.canContinue ? <Link href="/continuar" prefetch={false} className="g-pill">Continuar praticando <ArrowRight size={17} aria-hidden="true" /></Link>
            : <Link href="/today" className="g-pill">Praticar em contexto <ArrowUpRight size={17} aria-hidden="true" /></Link>}
        {completed > 0 ? <button type="button" className="gm-link" onClick={() => window.location.reload()}>Ver próximas revisões</button> : <Link href="/library" className="gm-link">Abrir coleção</Link>}
      </div>
    </header>
    {returns.length > 0 ? <ReturnTimeline returns={returns} /> : null}
    <PracticeRoutes />
  </div>
  // Bottom to top: what is answered leaves over the current phrase, and the next one already waits under it.
  const shown = [
    ...(queue[1] ? [{ card: queue[1], turn: completed + 1, state: 'next' as const }] : []),
    { card: active, turn: completed, state: 'active' as const },
    ...leaving.map(item => ({ ...item, state: 'leaving' as const })),
  ]
  return <div className="gm gm-review" data-testid="review-page" data-granola="review" data-study-focus="">
    <RootState name="focus" />
    <div ref={screen} className="rv-screen" style={reviewMomentVars}>
      <div className="gm-session">
        <div className="gm-session-top">
          <p className="gm-eyebrow">{sessionTitle || 'Revisão de hoje'}</p>
          <div className="gm-session-tools">
            <span className="gm-session-count" aria-live="polite"><strong key={completed}>{completed}</strong> de {total}</span>
            <Link href="/home" className="gm-icon-button" aria-label="Pausar revisão"><X size={18} aria-hidden="true" /></Link>
          </div>
        </div>
        <div className="gm-meter" role="progressbar" aria-label="Revisão diária" aria-valuenow={completed} aria-valuemin={0} aria-valuemax={total}><span style={{ transform: `scaleX(${total ? completed / total : 0})` }} /></div>
      </div>
      <div className="rv-pile">
        {queue.length > 2 ? <span key={`far-${completed}`} className="rv-far" aria-hidden="true" /> : null}
        {shown.map(({ card, turn, state }) => <ReviewCard key={turnOf(card)} card={card} pool={pools(card)} state={state} risen={turn > 0} mode={mode}
          // Completar frase alternates: two cards with words to pick (banana peels among them), then one to write.
          clozeFormat={turn % 3 === 2 ? 'write' : 'pick'} ready={ready} firstDay={Boolean(rest?.firstDay)} error={state === 'active' ? error : ''} onMode={setMode} onRate={rate} onGone={gone => setLeaving(current => current.filter(item => turnOf(item.card) !== turnOf(gone)))} />)}
      </div>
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
