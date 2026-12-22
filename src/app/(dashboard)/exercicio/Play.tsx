/* eslint-disable */
// @ts-nocheck
'use client'
import { useEffect, useRef } from 'react'
import TypingMode from '@/features/game/components/TypingMode'
import ListeningMode from '@/features/game/components/ListeningMode'
import MatchingGame from '@/features/game/components/MatchingGame'
import MultipleChoice from '@/features/game/components/MultipleChoice'
import ReadingComprehension from '@/features/game/components/ReadingComprehension'
import SentenceBuildMode from '@/features/game/components/SentenceBuildMode'
import Flashcard from '@/features/game/components/Flashcard'
import GameClient from '../play/[assignmentId]/GameClient'
import { AnswerActions, AnswerFrame, PhrasePanel } from '@/features/game/components/AnswerPanel'
import SpeakingMode from '@/features/game/components/SpeakingMode'
import { judgeSpoken } from '@/features/game/lib/spokenForm'
import BlitzHud from '@/features/blitz/components/BlitzHud'
import BlitzResult from '@/features/blitz/components/BlitzResult'
import ModalPortal from '@/components/ui/ModalPortal'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import AudioButton from '@/components/ui/AudioButton'
import { ArrowRight, Mic, X, Check } from 'lucide-react'
import { publicFonts } from '@/components/public/publicFonts'
import '@/app/blitz.css'
import BlitzShell from '@/features/blitz/components/BlitzShell'
const PH = [['Can I have the bill, please?', 'Pode me trazer a conta, por favor?'], ['Goodbye', 'Tchau'], ['I usually wake up at seven.', 'Eu costumo acordar às sete.'], ['She is my older sister.', 'Ela é minha irmã mais velha.'], ['Where is the nearest bus stop?', 'Onde fica o ponto de ônibus mais próximo?']]
const cards = PH.map(([en, pt], i) => ({ id: `c${i}`, pack_id: 'p', english_phrase: en, portuguese_translation: pt, en, pt, audio_url: null }))
const set = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
const wait = (ms) => new Promise(r => setTimeout(r, ms))
export default function Play({ m, s, c, f, r }) {
  const root = useRef(null)
  useEffect(() => { let on = true; (async () => {
    await wait(900); if (!on || (s === 'idle' && c !== 'licao')) return
    if (c === 'licao') { [...document.querySelectorAll('.gm-play .g-pill')].find(b => /Come|Inici/.test(b.textContent))?.click(); await wait(700); if (s === 'começo') return }
    const base = root.current ?? document; const q = (x) => base.querySelector(x), all = (x) => [...base.querySelectorAll(x)]
    if (s === 'idle') return
    if (m === 'typing' || m === 'listening' || m === 'typing-pt') { const el = q('input'); const en = m !== 'typing-pt'; set(el, r ? r : s === 'right' ? (en ? 'can i have the bill please' : 'Pode me trazer a conta, por favor?') : s === 'near' ? (en ? 'Can I have bill, please' : 'Pode me trazer a conta por fabor') : (en ? 'Can I have the bell now' : 'Onde fica o hotel?')); await wait(200); if (s !== 'typed') q('button[type=submit]').click() }
    if (m === 'mc' || m === 'reading') { const o = all('.kx-answer'); const i = o.findIndex(b => b.textContent.includes('Pode me trazer')); o[s === 'wrong' ? (i + 1) % o.length : i].click(); await wait(200); if (s !== 'typed') q('.kx-go').click() }
    if (m === 'flash') q('.kx-card').click()
    if (m === 'build') { const order = s === 'wrong' ? ['I', 'Can', 'have', 'the', 'bill,', 'please'] : ['Can', 'I', 'have', 'the', 'bill,', 'please']; for (const w of (s === 'typed' ? order.slice(0, 3) : order)) { all('.kx-words .kx-word').find(b => b.textContent === w)?.click(); await wait(60) } if (s !== 'typed') q('.kx-go').click() }
    if (m === 'matching') { const o = all('.kx-pair'); const f = (t) => o.find(b => b.textContent.includes(t)); f('Goodbye').click(); await wait(100); f('Tchau').click(); await wait(300); f('older sister').click(); if (s === 'wrong') { await wait(100); f('acordar').click() } }
  })(); return () => { on = false } }, [m, s])
  const n = () => {}
  if (c === 'licao') return <GameClient cards={cards} gameMode={({ mc: 'multiple_choice', flash: 'flashcard', 'typing-pt': 'typing', speak: 'speaking' })[m] ?? m} assignmentId={'t-' + m + s} packName="No restaurante" typingDirection={m === 'typing-pt' ? 'en-to-pt' : 'pt-to-en'} timerConfig={{ timeLimitMinutes: null, startedAt: null, deadlineAt: null }} />
  const miss = (id, en, pt, mode, detail) => ({ cardId: id, englishPhrase: en, portugueseHint: pt, mode, detail })
  if (m === 'fim') return <BlitzShell><ModalPortal closeOnBackdrop={false} lockScroll className="blitz-result-overlay"><BlitzResult score={s === 'right' ? 1840 : 320} saveStatus="saved" maxCombo={s === 'right' ? 12 : 3} cardsAnswered={14} personalBest={1840} isNewRecord={s === 'right'} streakUpdated={s === 'right'} questsCompleted={s === 'right' ? ['blitz_session'] : []} misses={s === 'right' ? [] : [miss('c0', PH[0][0], PH[0][1], 'typing', 'Você escreveu: can i have bill'), miss('c2', PH[2][0], PH[2][1], 'listening', '')]} priorityReviewCardIds={s === 'right' ? [] : ['c0', 'c2']} source={s === 'ai' ? 'ai' : 'standard'} aiPack={s === 'ai' ? { name: 'No aeroporto', cards: [] } : null} onPlayAgain={n} onClose={n} /></ModalPortal></BlitzShell>
  if (m === 'sair') return <BlitzShell><ConfirmDialog title="Sair do Blitz?" description="Seu progresso desta partida será perdido." confirmLabel="Sair" cancelLabel="Continuar" surfaceClassName={`blitz-confirm ${publicFonts}`} onConfirm={n} onCancel={n} /></BlitzShell>
  if (m === 'fala' && s !== 'idle') { const right = s === 'right', j = judgeSpoken(PH[0][0], right ? 'can i have the bill please' : 'can i have bill'); const b = <AnswerFrame tone="speaking" view={right ? 'right' : 'wrong'} verdict={j.verdict}><PhrasePanel titleKey={s} title={right ? <>Frase <em>completa.</em></> : <>Faltou <em>um pedaço.</em></>} text={PH[0][0]} marks={j.marks} translation={PH[0][1]} said={right ? undefined : { label: 'Eu ouvi', text: 'can i have bill' }}><AudioButton className="speech-player" url={null} fallbackText={PH[0][0]} variant="game" /></PhrasePanel><AnswerActions note="Você falou tudo."><button className="g-pill">{right ? <>Continuar <ArrowRight size={18} /></> : <><Mic size={18} /> Falar de novo</>}</button><button className="g-pill g-pill--ghost">{right ? 'Falar de novo' : 'Seguir assim mesmo'}</button></AnswerActions></AnswerFrame>; return c === 'blitz' ? <BlitzShell><div className="blitz-match"><div className="blitz-round">{b}</div></div></BlitzShell> : <div className="gm gm-play gm-exercises" data-granola="play" data-phase="playing">{b}</div> }
  const card = f ? { ...cards[0], id: 'cf', english_phrase: f[0], portuguese_translation: f[1], en: f[0], pt: f[1] } : cards[0], p = { card, allCards: cards, onCorrect: n, onWrong: n, variant: c === 'blitz' ? 'blitz' : undefined }
  const body = <div ref={root}>{m === 'fala' ? <SpeakingMode {...p} variant={c === 'blitz' ? 'blitz' : 'practice'} /> : m === 'typing' ? <TypingMode {...p} variant="practice" /> : m === 'typing-pt' ? <TypingMode {...p} direction="en-to-pt" variant="practice" /> : m === 'listening' ? <ListeningMode {...p} /> : m === 'mc' ? <MultipleChoice {...p} variant={c === 'blitz' ? 'blitz' : 'assignment'} /> : m === 'matching' ? <MatchingGame cards={cards.slice(0, 4)} layout={c === 'blitz' ? 'compact' : 'default'} celebration={false} onCorrect={n} onWrong={n} onFinish={n} /> : m === 'reading' ? <ReadingComprehension {...p} passageText="It is Friday night and the restaurant is full. Ana finishes her coffee, looks for the waiter and raises her hand. She is ready to go home." /> : m === 'build' ? <SentenceBuildMode {...p} /> : <Flashcard {...p} />}</div>
  if (c === 'blitz') return <BlitzShell><div className="blitz-match"><header className="blitz-match-heading"><h1>Blitz</h1><button className="blitz-close" aria-label="Sair"><X size={20} /></button></header><BlitzHud startedAt={Date.now() - 47000} lives={2} score={320} combo={4} mode="typing" cardsAnswered={6} totalCards={20} adaptationLabel="" /><div className="blitz-round-feedback" data-kind="correct"><Check size={16} />Certo, +30</div><div className="blitz-round">{body}</div></div></BlitzShell>
  return <div className="gm gm-play gm-exercises assignment-activity" data-granola="play" data-phase="playing"><div className="gm-play-stage activity-exercise">{body}</div></div>
}
