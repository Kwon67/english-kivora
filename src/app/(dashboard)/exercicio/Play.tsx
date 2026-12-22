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
import BlitzShell from '@/features/blitz/components/BlitzShell'
const PH = [['Can I have the bill, please?', 'Pode me trazer a conta, por favor?'], ['Goodbye', 'Tchau'], ['I usually wake up at seven.', 'Eu costumo acordar às sete.'], ['She is my older sister.', 'Ela é minha irmã mais velha.'], ['Where is the nearest bus stop?', 'Onde fica o ponto de ônibus mais próximo?']]
const cards = PH.map(([en, pt], i) => ({ id: `c${i}`, pack_id: 'p', english_phrase: en, portuguese_translation: pt, en, pt, audio_url: null }))
const set = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
const wait = (ms) => new Promise(r => setTimeout(r, ms))
export default function Play({ m, s, c }) {
  const root = useRef(null)
  useEffect(() => { let on = true; (async () => {
    await wait(900); if (!on || s === 'idle') return
    const q = (x) => root.current.querySelector(x), all = (x) => [...root.current.querySelectorAll(x)]
    if (m === 'typing' || m === 'listening' || m === 'typing-pt') { const el = q('input'); const en = m !== 'typing-pt'; set(el, s === 'right' ? (en ? 'can i have the bill please' : 'Pode me trazer a conta, por favor?') : s === 'near' ? (en ? 'Can I have bill, please' : 'Pode me trazer a conta por fabor') : (en ? 'Can I have the bell now' : 'Onde fica o hotel?')); await wait(200); if (s !== 'typed') q('button[type=submit]').click() }
    if (m === 'mc' || m === 'reading') { const o = all('.kx-answer'); const i = o.findIndex(b => b.textContent.includes('Pode me trazer')); o[s === 'wrong' ? (i + 1) % o.length : i].click(); await wait(200); if (s !== 'typed') q('.kx-go').click() }
    if (m === 'flash') q('.kx-card').click()
    if (m === 'build') { const order = s === 'wrong' ? ['I', 'Can', 'have', 'the', 'bill,', 'please'] : ['Can', 'I', 'have', 'the', 'bill,', 'please']; for (const w of (s === 'typed' ? order.slice(0, 3) : order)) { all('.kx-words .kx-word').find(b => b.textContent === w)?.click(); await wait(60) } if (s !== 'typed') q('.kx-go').click() }
    if (m === 'matching') { const o = all('.kx-pair'); const f = (t) => o.find(b => b.textContent.includes(t)); f('Goodbye').click(); await wait(100); f('Tchau').click(); await wait(300); f('older sister').click(); if (s === 'wrong') { await wait(100); f('acordar').click() } }
  })(); return () => { on = false } }, [m, s])
  const n = () => {}
  const card = cards[0], p = { card, allCards: cards, onCorrect: n, onWrong: n, variant: c === 'blitz' ? 'blitz' : undefined }
  const body = <div ref={root}>{m === 'typing' ? <TypingMode {...p} variant="practice" /> : m === 'typing-pt' ? <TypingMode {...p} direction="en-to-pt" variant="practice" /> : m === 'listening' ? <ListeningMode {...p} /> : m === 'mc' ? <MultipleChoice {...p} variant={c === 'blitz' ? 'blitz' : 'assignment'} /> : m === 'matching' ? <MatchingGame cards={cards.slice(0, 4)} layout={c === 'blitz' ? 'compact' : 'default'} celebration={false} onCorrect={n} onWrong={n} onFinish={n} /> : m === 'reading' ? <ReadingComprehension {...p} passageText="It is Friday night and the restaurant is full. Ana finishes her coffee, looks for the waiter and raises her hand. She is ready to go home." /> : m === 'build' ? <SentenceBuildMode {...p} /> : <Flashcard {...p} />}</div>
  if (c === 'blitz') return <BlitzShell><div className="blitz-match"><div className="blitz-round">{body}</div></div></BlitzShell>
  return <div className="gm gm-play gm-exercises assignment-activity" data-granola="play" data-phase="playing"><div className="gm-play-stage activity-exercise">{body}</div></div>
}
