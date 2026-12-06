'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import Image from 'next/image'
import { Keyboard, Mic } from 'lucide-react'
import styles from './KivoraLanding.module.css'
import { landingTrack } from './landingTrack'
import { brandAsset } from '@/lib/brandAssets'

type Mode = 'voice' | 'text'

const script = {
  voice: { said: 'I want a table for two.', lead: 'Boa! Soa mais natural assim:', line: 'Could we get a table for two?' },
  text: { said: 'How do I say “saudade”?', lead: 'Não tem tradução exata. O mais perto é', line: 'I miss you. I miss home.' },
}

const bars = Array.from({ length: 16 }, (_, index) => ({
  '--d': `${(.42 + ((index * 53) % 40) / 100).toFixed(2)}s`,
  '--w': `-${(((index * 29) % 100) / 100).toFixed(2)}s`,
  '--lo': (.18 + ((index * 17) % 30) / 100).toFixed(2),
}) as CSSProperties)

// Phases of one exchange: 0 empty, 1 the person speaks or types, 2 the message is in, 3 the tutor types, 4 the reply.
type View = { mode: Mode, phase: number, typed: number, clearing: boolean }
const other = (mode: Mode): Mode => mode === 'voice' ? 'text' : 'voice'

export default function ModeChat() {
  const root = useRef<HTMLDivElement>(null)
  const [play, setPlay] = useState<{ mode: Mode, run: number }>({ mode: 'voice', run: 0 })
  const [view, setView] = useState<View>({ mode: 'voice', phase: 4, typed: 0, clearing: false })
  const inView = useRef(false)
  const idle = useRef(true)
  const quietUntil = useRef(0)
  const retry = useRef<number>(undefined)

  const next = useCallback(function advance() {
    window.clearTimeout(retry.current)
    if (!inView.current || document.hidden) { idle.current = true; return }
    const wait = quietUntil.current - Date.now()
    if (wait > 0) { retry.current = window.setTimeout(advance, wait); return }
    idle.current = false
    setPlay(current => ({ mode: other(current.mode), run: current.run + 1 }))
  }, [])

  // One run of the exchange, timed on the clock; leaving the run early cancels every step still waiting.
  useEffect(() => {
    if (play.run === 0) return
    idle.current = false
    const timers: number[] = []
    const at = (ms: number, step: () => void) => { timers.push(window.setTimeout(step, ms)) }
    const { said } = script[play.mode]
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      at(0, () => setView({ mode: play.mode, phase: 4, typed: said.length, clearing: false }))
      return () => timers.forEach(window.clearTimeout)
    }
    at(0, () => setView(current => ({ ...current, clearing: true })))
    at(320, () => setView({ mode: play.mode, phase: 0, typed: 0, clearing: false }))
    at(420, () => setView(current => ({ ...current, phase: 1 })))
    let sent = 2000
    if (play.mode === 'text') {
      for (let index = 1; index <= said.length; index++) at(560 + index * 46, () => setView(current => ({ ...current, typed: index })))
      sent = 560 + said.length * 46 + 380
    }
    at(sent, () => setView(current => ({ ...current, phase: 2, typed: said.length })))
    at(sent + 800, () => setView(current => ({ ...current, phase: 3 })))
    at(sent + 2000, () => setView(current => ({ ...current, phase: 4 })))
    at(sent + 5400, next)
    return () => { timers.forEach(window.clearTimeout); window.clearTimeout(retry.current) }
  }, [play, next])

  useEffect(() => {
    const element = root.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => {
      inView.current = entry.isIntersecting
      if (entry.isIntersecting && idle.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        idle.current = false
        setPlay(current => ({ mode: current.run === 0 ? current.mode : other(current.mode), run: current.run + 1 }))
      }
    }, { threshold: .35 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  function choose(mode: Mode) {
    landingTrack('mode_toggle', { mode })
    quietUntil.current = Date.now() + 14000
    idle.current = false
    setPlay(current => ({ mode, run: current.run + 1 }))
  }

  const { mode, phase, typed, clearing } = view
  const line = script[mode]
  const listening = mode === 'voice' && phase === 1

  return (
    <div ref={root} className={styles.visualModes}>
      <div className={styles.chat} data-clearing={clearing || undefined} aria-label="Exemplo de conversa com o tutor">
        {phase >= 1 && (mode === 'voice' ? (
          <p key={`me-${play.run}`} className={styles.msg} data-from="me" data-voice={phase >= 2 ? 'done' : 'live'}>
            <span className={styles.voiceText}>
              {line.said.split(' ').map((word, index) => <span key={index} style={{ '--i': index } as CSSProperties}>{word} </span>)}
            </span>
            <span className={styles.voiceWave} aria-hidden="true">
              <Mic size={15} strokeWidth={1.8} />
              {bars.map((style, index) => <i key={index} style={style} />)}
            </span>
          </p>
        ) : (
          <p key={`me-${play.run}`} className={styles.msg} data-from="me" data-state={phase >= 2 ? 'sent' : 'draft'}>
            {line.said.slice(0, typed)}{phase < 2 && <span className={styles.chatCaret} aria-hidden="true" />}
          </p>
        ))}
        {phase >= 3 && (
          <div key={`tutor-${play.run}`} className={styles.tutorRow}>
            <span className={styles.tutorAvatar} aria-hidden="true"><Image src={brandAsset('/brand/kivora-mark.svg')} alt="" width={12} height={15} unoptimized /></span>
            {phase === 3
              ? <p className={styles.msg} data-from="tutor" aria-label="O tutor está digitando"><span className={styles.typingDots}><i /><i /><i /></span></p>
              : <p className={styles.msg} data-from="tutor" data-reply><span>{line.lead}</span> <strong lang="en">{line.line}</strong></p>}
          </div>
        )}
      </div>

      <div className={styles.modeToggle} role="group" aria-label="Como você quer praticar?" data-live={listening || undefined}
        style={{ '--m': play.mode === 'voice' ? 0 : 1 } as CSSProperties}>
        <span className={styles.modeThumb} aria-hidden="true" />
        <button type="button" aria-pressed={play.mode === 'voice'} onClick={() => choose('voice')}>
          <span className={styles.modeMic}><Mic size={18} strokeWidth={1.7} /></span> Falar
        </button>
        <button type="button" aria-pressed={play.mode === 'text'} onClick={() => choose('text')}>
          <Keyboard size={18} strokeWidth={1.7} /> Digitar
        </button>
      </div>
    </div>
  )
}
