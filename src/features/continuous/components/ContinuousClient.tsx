'use client'

import './continuous.css'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight, Flag, Flame, GraduationCap, Loader2, Mic, RotateCcw, Sprout, X } from 'lucide-react'
import { saveContinuousRoundAction } from '@/app/continuous-actions'
import RootState from '@/components/layout/RootState'
import TransitionSlot from '@/components/motion/TransitionSlot'
import LessonSong from '@/components/song/LessonSong'
import Display from '@/components/ui/Display'
import NextStep from '@/components/ui/NextStep'
import TopicMark from '@/components/ui/TopicMark'
import { useSessionForms } from '@/features/cards/lib/meaning/useSessionForms'
import '@/features/curriculum/components/activity.css'
import ListeningMode from '@/features/game/components/ListeningMode'
import MultipleChoice from '@/features/game/components/MultipleChoice'
import SentenceBuildMode from '@/features/game/components/SentenceBuildMode'
import SpeakingMode from '@/features/game/components/SpeakingMode'
import TypingMode from '@/features/game/components/TypingMode'
import { hasSpeechRecognitionSupport, SPEECH_FALLBACK_NOTICES, type SpeechUnavailableReason } from '@/features/game/lib/speechSupport'
import { feedback } from '@/lib/feedback'
import { markHomeNeedsResync } from '@/lib/homeNotices'
import { navBackTransitionTypes } from '@/lib/navigationTransitions'
import { placeAtStart } from '@/lib/placeAtStart'
import { lessonSong } from '@/lib/sound/song'
import { useOpenAtTop } from '@/lib/useOpenAtTop'
import { useUIStore } from '@/store/uiStore'
import type { Card } from '@/types/database.types'
import { describeLesson, describeNext, KIND_LABEL, phraseCount } from '../lib/copy'
import { emptyDay, isMastered, leavesOf, readDay, writeDay, type DayLog } from '../lib/dayLog'
import { EMPTY_SAVE, isEmptySave, mergeSaves, readOutbox, writeOutbox } from '../lib/outbox'
import { MIN_TO_SPEAK, ROUND_SIZE, type FormatsOf } from '../lib/round'
import { advance, answerStep, growPool, isOver, makeFormatsOf, meetPhrase, startSession, summarize, withoutSaved, withoutSpeech, type Move, type Session } from '../lib/session'
import type { ContinuousOffer, ContinuousPhrase, ContinuousSave } from '../lib/types'
import ClozeMode from './ClozeMode'
import LeafMeter from './LeafMeter'
import MeetPhrase from './MeetPhrase'

/** Escolher mostra a resposta certa na própria lista, então segue sozinho depois de um instante. */
const RIGHT_PAUSE_MS = 800
const WRONG_PAUSE_MS = 1_400
/** Daqui pra cima, num celular baixo, a frase usa letra menor pra caber com os botões. */
const WORDY = 40

type Stage = { cards: Card[]; texts: string[]; formatsOf: FormatsOf }

const store = () => (typeof window === 'undefined' ? null : window.localStorage)

const toCard = (phrase: ContinuousPhrase) => ({
  id: phrase.id, pack_id: phrase.packId, english_phrase: phrase.english, portuguese_translation: phrase.portuguese,
  accepted_translations: phrase.accepted, audio_url: phrase.audioUrl,
} as Card)

function Shell({ children, phase }: { children: ReactNode; phase: 'playing' | 'screen' }) {
  return (
    <div className="gm gm-play gm-exercises assignment-activity kn" data-granola="play" data-phase={phase}>
      {phase === 'playing' ? <RootState name="playing" /> : null}
      {children}
    </div>
  )
}

export default function ContinuousClient({ userId, today, offer: firstOffer, pool: firstPool }: {
  userId: string
  today: string
  offer: ContinuousOffer
  pool: ContinuousPhrase[]
}) {
  const router = useRouter()
  const [screen, setScreen] = useState<'landing' | 'playing' | 'result'>('landing')
  const [offer, setOffer] = useState(firstOffer)
  const [pool, setPool] = useState(firstPool)
  const [day, setDay] = useState<DayLog>(() => emptyDay(today))
  const [before, setBefore] = useState<DayLog>(day)
  const [session, setSession] = useState<Session | null>(null)
  /** As frases que servem de alternativa ficam as mesmas até o fim da rodada, mesmo que chegue lição nova no meio. */
  const [stage, setStage] = useState<Stage>({ cards: [], texts: [], formatsOf: () => ['escolha'] })
  /** Só vira falso num navegador que não reconhece voz. */
  const [hears, setHears] = useState(true)
  /** A fala parou nesta visita, e por quê. O aviso fica no exercício que entrou no lugar. */
  const [speechOff, setSpeechOff] = useState<{ reason: SpeechUnavailableReason; round: number; at: number } | null>(null)
  const [saving, setSaving] = useState(false)
  const [unsaved, setUnsaved] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const outbox = useRef<ContinuousSave>(EMPTY_SAVE)
  const inFlight = useRef<Promise<boolean> | null>(null)
  const pause = useRef<number | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  /** Manda o que está na caixa de saída. O que falhar fica nela, no aparelho, e vai na próxima. */
  const flush = useCallback((): Promise<boolean> => {
    if (inFlight.current) return inFlight.current
    const sent = outbox.current
    if (isEmptySave(sent)) return Promise.resolve(true)
    setSaving(true)
    const run = saveContinuousRoundAction(sent)
      .then((result) => {
        if (!result.success) throw new Error('unsaved')
        outbox.current = withoutSaved(outbox.current, sent)
        writeOutbox(store(), userId, outbox.current)
        setOffer(result.offer)
        setUnsaved(false)
        markHomeNeedsResync()
        return true
      })
      .catch(() => { setUnsaved(true); return false })
      .finally(() => { inFlight.current = null; setSaving(false) })
    inFlight.current = run
    return run
  }, [userId])

  // O que ficou pra trás numa visita anterior vai junto com esta. E quem sai no meio da rodada não perde o que respondeu.
  useEffect(() => {
    outbox.current = mergeSaves(readOutbox(store(), userId), outbox.current)
    const timer = window.setTimeout(() => { if (!hasSpeechRecognitionSupport()) setHears(false); void flush() }, 0)
    return () => { window.clearTimeout(timer); void flush() }
  }, [flush, userId])
  useEffect(() => () => { if (pause.current !== null) window.clearTimeout(pause.current) }, [])

  const setZenMode = useUIStore((state) => state.setZenMode)
  useEffect(() => {
    setZenMode(screen !== 'landing')
    return () => setZenMode(false)
  }, [screen, setZenMode])

  const at = session?.at ?? 0
  useEffect(() => { placeAtStart(document.querySelector(".gm-play[data-phase='playing']")) }, [at])
  useOpenAtTop(screen === 'result' ? `result-${session?.number}` : null)
  useEffect(() => { if (screen === 'result') heading.current?.focus({ preventScroll: true }) }, [screen, session?.number])

  const rightCount = session?.answers.filter((answer) => answer.right).length ?? 0
  useEffect(() => { feedback.tune(rightCount) }, [rightCount, session?.number])
  const typedNext = (session?.steps.slice(session.at) ?? []).flatMap((item) => item.type === 'do' && ['sentido', 'ingles', 'montar'].includes(item.format) ? [toCard(item.phrase)] : [])
  useSessionForms(typedNext, screen === 'playing')
  const song = useMemo(() => lessonSong({
    correctIds: session?.answers.filter((answer) => answer.right).map((answer) => answer.id) ?? [],
    missedIds: session?.answers.filter((answer) => !answer.right).map((answer) => answer.id) ?? [],
    correct: rightCount,
  }), [session?.answers, rightCount])

  function apply(move: Move) {
    setSession(move.session)
    if (move.day !== day) { setDay(move.day); writeDay(store(), userId, move.day) }
    if (isEmptySave(move.save)) return
    outbox.current = mergeSaves(outbox.current, move.save)
    writeOutbox(store(), userId, outbox.current)
  }

  function start(speaking = false) {
    // O dia vive no aparelho: lido no toque, nunca durante o desenho da página.
    const current = screen === 'landing' ? readDay(store(), userId, today) : day
    const known = new Set(pool.map((phrase) => phrase.id))
    const phrases = [...(offer.lesson?.fresh ?? []).filter((phrase) => !known.has(phrase.id)), ...pool]
    if (speaking) setSpeechOff(null)
    const formatsOf = makeFormatsOf(phrases, hasSpeechRecognitionSupport() && (speaking || !speechOff))
    const next = startSession({ offer, pool, day: current, formatsOf, speaking })
    if (!next) return
    setStage({ cards: phrases.map(toCard), texts: phrases.map((phrase) => phrase.english), formatsOf })
    setDay(current)
    setBefore(current)
    setSession(next)
    setScreen('playing')
  }

  function finish(done: Session, log: DayLog) {
    // Rodada interrompida logo no começo não gasta a vez do desafio.
    const size = Math.min(ROUND_SIZE, done.steps.filter((step) => step.type === 'do' && !step.secondChance).length)
    const counted = done.answers.length >= size / 2 ? { ...log, rounds: log.rounds + 1, spoken: (log.spoken ?? 0) + (done.kind === 'fala' ? 1 : 0) } : log
    setSession(done)
    setDay(counted)
    writeDay(store(), userId, counted)
    setPool((current) => growPool(current, done))
    setScreen('result')
    void flush()
  }

  function goOn(current: Session, log: DayLog) {
    const next = advance(current)
    if (isOver(next)) finish(next, log)
    else setSession(next)
  }

  function meet() {
    if (!session) return
    const move = meetPhrase(session, day, offer.lesson?.packId)
    apply(move)
    if (isOver(move.session)) finish(move.session, move.day)
  }

  function answer(right: boolean) {
    if (!session) return null
    const move = answerStep(session, day, right, stage.formatsOf)
    apply(move)
    return move
  }

  /** Escolher responde e segue sozinho; os outros mostram o resultado e esperam o toque. */
  function choose(right: boolean) {
    const move = answer(right)
    if (!move) return
    pause.current = window.setTimeout(() => goOn(move.session, move.day), right ? RIGHT_PAUSE_MS : WRONG_PAUSE_MS)
  }

  const report = (right: boolean) => (_latency?: number, mode: 'report' | 'move' | 'both' = 'both') => {
    if (mode === 'move') { if (session) goOn(session, day) }
    else if (mode === 'report') answer(right)
    else choose(right)
  }

  function stopSpeaking(reason: SpeechUnavailableReason) {
    if (!session) return
    setSpeechOff({ reason, round: session.number, at: session.at })
    setSession(withoutSpeech(session, stage.formatsOf))
  }

  function quit() {
    if (pause.current !== null) window.clearTimeout(pause.current)
    if (!session) return
    if (session.answers.length === 0 && session.met.length === 0) { setScreen('landing'); return }
    finish(session, day)
  }

  async function leave() {
    setLeaving(true)
    await flush()
    markHomeNeedsResync()
    router.push('/home?sessionComplete=true#trilha', { transitionTypes: navBackTransitionTypes })
  }

  const lessonRow = describeLesson(offer)
  const recorded = pool.filter((phrase) => phrase.audio).length

  if (screen === 'landing' || !session) {
    const waiting = pool.filter((phrase) => phrase.shaky || phrase.due).length
    return (
      <Shell phase="screen">
        <h1 className="sr-only">Modo contínuo</h1>
        <NextStep id="kn-title" className="k-next--page" tag="Modo contínuo" title="Continue praticando." mark="praticando."
          copy={`Rodadas de uns 3 minutos${hears ? ' pra ouvir, falar e escrever' : ', no seu ritmo'}. ${waiting > 0 ? offer.lesson ? 'Primeiro o que está escapando, depois coisa nova.' : 'Primeiro o que está escapando, depois um passo mais difícil.' : offer.lesson ? 'Você conhece umas frases e já usa cada uma.' : 'As suas frases, cada vez de um jeito mais difícil.'}`}>
          <button type="button" className="g-pill" onClick={() => start()} data-testid="continuous-start">Começar <ArrowRight size={18} aria-hidden="true" /></button>
          <Link href="/home" transitionTypes={navBackTransitionTypes} className="gm-link">Voltar ao início</Link>
        </NextStep>
        <section aria-labelledby="kn-next">
          <div className="gm-section-head"><h2 id="kn-next">O que vem <em>por aí.</em></h2></div>
          <ul className="gm-rows">
            {recorded >= MIN_TO_SPEAK ? <SpeakRow hears={hears} onStart={() => start(true)} /> : null}
            {waiting > 0 ? <Row icon={RotateCcw} title="O que está escapando" meta={`${phraseCount(waiting)} ${waiting === 1 ? 'volta' : 'voltam'} primeiro, de outro jeito.`} /> : null}
            <Row icon={Sprout} title={lessonRow.title} meta={lessonRow.meta} />
            <Row icon={Flag} title="Um desafio a cada 3 rodadas" meta="As frases que deram trabalho, agora sem ajuda." />
            {offer.exam ? <ExamRow exam={offer.exam} /> : null}
          </ul>
          <p className="gm-note kn-note">Aqui nada vale nota: seu nível só muda na prova. O que você errar volta na Revisão, no dia certo.</p>
        </section>
      </Shell>
    )
  }

  if (screen === 'result') {
    const result = summarize(session, before, day)
    const mastered = result.mastered.length
    const early = !isOver(session)
    const perfect = result.total > 0 && result.right === result.total
    return (
      <Shell phase="screen">
        <LessonSong key={session.number} steps={song} />
        <header aria-busy={saving}>
          <p className="gm-eyebrow">{KIND_LABEL[session.kind]}{session.lesson ? ` · ${session.lesson}` : ''}</p>
          <Display key={session.number} className="gm-display--md" ref={heading} tabIndex={-1}>
            {mastered > 0 ? <>{phraseCount(mastered)} <em>{mastered === 1 ? 'dominada.' : 'dominadas.'}</em></>
              : early ? <>Pausa <em>feita.</em></>
                : session.kind === 'desafio' ? <>Desafio <em>{perfect ? 'vencido.' : 'fechado.'}</em></>
                  : perfect ? <>Rodada <em>sem erro.</em></> : <>Rodada <em>fechada.</em></>}
          </Display>
          <p className="gm-sub">
            {result.total > 0 ? `Você acertou ${result.right} de ${result.total} de primeira. ` : ''}{describeNext(offer, day, pool)}
          </p>
          {unsaved && !saving ? <p role="alert" className="gm-alert">A internet falhou e esta rodada ainda não foi salva. Ela está guardada aqui e vai na próxima.</p> : null}
          <div className="gm-actions">
            <button type="button" onClick={() => start()} disabled={leaving} className="g-pill touch-manipulation" data-testid="continuous-next">Continuar <ArrowRight size={17} aria-hidden="true" /></button>
            <button type="button" onClick={leave} disabled={leaving} className="g-pill g-pill--ghost touch-manipulation" data-testid="continuous-stop">
              {leaving ? <><Loader2 size={17} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />Salvando</> : 'Parar por hoje'}
            </button>
          </div>
          {speechOff && hears ? <p className="gm-note kn-note">A fala está desligada por enquanto. <button type="button" className="kn-again" onClick={() => setSpeechOff(null)}>Voltar a falar</button></p> : null}
        </header>

        {offer.exam || (hears && recorded >= MIN_TO_SPEAK) ? (
          <ul className="gm-rows">
            {hears && recorded >= MIN_TO_SPEAK ? <SpeakRow hears onStart={() => start(true)} /> : null}
            {offer.exam ? <ExamRow exam={offer.exam} /> : null}
          </ul>
        ) : null}

        <section aria-labelledby="kn-phrases">
          <div className="gm-section-head"><h2 id="kn-phrases">Frases <em>desta rodada.</em></h2></div>
          <ul className="kn-phrases">
            {result.phrases.map((phrase) => (
              <li key={phrase.id} data-mastered={isMastered(day, phrase.id) || undefined}>
                <span><strong lang="en">{phrase.english}</strong><small>{phrase.portuguese}</small></span>
                <LeafMeter filled={leavesOf(day, phrase.id)} />
              </li>
            ))}
          </ul>
          <p className="gm-note kn-note">Cada folha é um jeito diferente em que a frase saiu certa de primeira. Com três, ela está dominada por hoje.</p>
        </section>
      </Shell>
    )
  }

  const step = session.steps[session.at]
  const exercises = session.steps.filter((item) => item.type === 'do').length
  const position = Math.min(exercises, session.steps.slice(0, session.at + 1).filter((item) => item.type === 'do').length || 1)
  const hot = streakOf(session)
  const card = step ? toCard(step.phrase) : null
  return (
    <Shell phase="playing">
      <header className="gm-play-bar">
        <button type="button" aria-label="Parar a rodada" title="Parar a rodada" onClick={quit} className="gm-icon-button gm-play-exit"><X size={18} strokeWidth={1.5} aria-hidden="true" /></button>
        <div className="gm-play-title">
          <p>{KIND_LABEL[session.kind]}</p>
          <h1>{session.lesson ?? (session.kind === 'desafio' ? 'Agora sem ajuda' : session.kind === 'fala' ? 'Em voz alta' : 'Suas frases, de outro jeito')}</h1>
        </div>
        <p className="gm-quiz-count">
          <span className="sr-only">Exercício {position} de {exercises}</span>
          <span aria-hidden="true"><strong>{position}</strong> de {exercises}</span>
        </p>
        <div className="gm-quiz-track" role="progressbar" aria-label="Progresso da rodada" aria-valuemin={0} aria-valuemax={session.steps.length} aria-valuenow={session.at}>
          <span style={{ transform: `scaleX(${session.at / Math.max(1, session.steps.length)})` }} />
        </div>
        <dl className="gm-play-metrics">
          <div><dt>Rodada</dt><dd>{session.number}</dd></div>
          <div><dt>Sequência</dt><dd className="gm-play-streak" data-hot={hot >= 3}><Flame size={14} strokeWidth={1.75} aria-hidden="true" /><span key={hot}>{hot}</span></dd></div>
        </dl>
      </header>
      <div className="gm-play-stage activity-exercise">
        <TransitionSlot duration={0.16} enterY={4} ease="expo.out" animateFirst={false}>
          {step && card ? (
            <div key={`${session.number}-${session.at}-${step.type === 'meet' ? 'meet' : step.format}`} data-wordy={step.phrase.english.length > WORDY || undefined}>
              {step.type === 'meet' ? <MeetPhrase phrase={step.phrase} onNext={meet} /> : null}
              {step.type === 'do' && step.format === 'escolha' ? <MultipleChoice variant="assignment" card={card} allCards={stage.cards} onCorrect={() => choose(true)} onWrong={() => choose(false)} /> : null}
              {step.type === 'do' && step.format === 'completar' ? <ClozeMode phrase={step.phrase} others={stage.texts.filter((text) => text !== step.phrase.english)} onAnswer={answer} onNext={() => goOn(session, day)} /> : null}
              {step.type === 'do' && step.format === 'montar' ? <SentenceBuildMode card={card} onCorrect={report(true)} onWrong={report(false)} /> : null}
              {speechOff && speechOff.at === session.at && speechOff.round === session.number ? <p className="gm-note gm-play-fallback">{SPEECH_FALLBACK_NOTICES[speechOff.reason]}</p> : null}
              {step.type === 'do' && step.format === 'ouvir' ? <ListeningMode card={card} onCorrect={report(true)} onWrong={report(false)} /> : null}
              {step.type === 'do' && (step.format === 'sentido' || step.format === 'ingles') ? <TypingMode card={card} direction={step.format === 'ingles' ? 'pt-to-en' : 'en-to-pt'} onCorrect={report(true)} onWrong={report(false)} /> : null}
              {step.type === 'do' && step.format === 'falar' ? (
                <>
                  <SpeakingMode card={card} onCorrect={report(true)} onWrong={report(false)} onSkip={() => goOn(session, day)} onSpeechUnavailable={stopSpeaking} />
                  {session.answered ? null : <div className="gm-actions kn-quiet"><button type="button" className="gm-link" onClick={() => stopSpeaking('chosen')}>Não posso falar agora</button></div>}
                </>
              ) : null}
            </div>
          ) : null}
        </TransitionSlot>
      </div>
    </Shell>
  )
}

/** Quantos acertos seguidos até aqui. */
function streakOf(session: Session) {
  let streak = 0
  for (const answer of session.answers) streak = answer.right ? streak + 1 : 0
  return streak
}

function Row({ icon, title, meta }: { icon: typeof Flag; title: string; meta: string }) {
  return (
    <li className="gm-row gm-row--static">
      <TopicMark icon={icon} />
      <span className="gm-row-copy"><span className="gm-row-title">{title}</span><span className="gm-row-meta">{meta}</span></span>
      <span />
    </li>
  )
}

/** A rodada só de fala abre daqui, sem esperar a vez dela. */
function SpeakRow({ hears, onStart }: { hears: boolean; onStart: () => void }) {
  if (!hears) return <Row icon={Mic} title="Ouvir e repetir em voz alta" meta="Este navegador não reconhece voz. No Safari ou no Chrome a fala entra nas rodadas." />
  return (
    <li className="gm-row">
      <TopicMark icon={Mic} />
      <span className="gm-row-copy">
        <button type="button" onClick={onStart} className="gm-row-cover gm-row-title" data-testid="continuous-speak">Só fala: ouça e repita</button>
        <span className="gm-row-meta">Uma rodada inteira em voz alta: você ouve a frase e repete em inglês.</span>
      </span>
      <ArrowRight size={17} className="gm-row-arrow" aria-hidden="true" />
    </li>
  )
}

function ExamRow({ exam }: { exam: NonNullable<ContinuousOffer['exam']> }) {
  return (
    <li className="gm-row">
      <TopicMark icon={GraduationCap} />
      <span className="gm-row-copy">
        <Link href={`/exam/${exam.level}`} prefetch={false} className="gm-row-cover gm-row-title">Fazer a prova do {exam.level}</Link>
        <span className="gm-row-meta">{exam.reason === 'lessons-done' ? 'Você fez todas as lições. Com 80% de acerto, abre o próximo nível.' : 'Pelo seu ritmo, você já passaria. Com 80% de acerto, abre o próximo nível.'}</span>
      </span>
      <ArrowRight size={17} className="gm-row-arrow" aria-hidden="true" />
    </li>
  )
}
