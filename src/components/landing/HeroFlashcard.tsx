'use client'

import { useRef, useState } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import styles from './MindmarketLanding.module.css'
import { landingTrack } from './kivora/landingTrack'

export default function HeroFlashcard() {
  const card = useRef<HTMLDivElement>(null)
  const audio = useRef<HTMLAudioElement>(null)
  const [sound, setSound] = useState<'ready' | 'playing' | 'error'>('ready')
  const interacted = useRef(false)
  const [pressed, setPressed] = useState(false)
  const [translated, setTranslated] = useState(false)

  useGSAP(() => {
    if (!interacted.current) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const face = card.current!.querySelector('button')!
    if (reduced.matches) {
      setTranslated(pressed)
      return
    }
    const flip = gsap.timeline()
      .to(face, { opacity: .65, duration: .1 })
      .call(() => setTranslated(pressed))
      .to(face, { opacity: 1, duration: .16, clearProps: 'opacity' })
    const finish = () => flip.progress(1)
    reduced.addEventListener('change', finish)
    return () => reduced.removeEventListener('change', finish)
  }, { dependencies: [pressed], scope: card, revertOnUpdate: true })

  async function playPhrase() {
    const player = audio.current
    if (!player) return
    landingTrack('audio_play', { where: 'como-funciona' })
    try {
      if (player.error) player.load()
      player.currentTime = 0
      await player.play()
    } catch {
      setSound('error')
    }
  }

  return <div data-field-reveal className={styles.phraseCard} ref={card}>
    <button type="button" className={styles.flipPhrase}
      aria-labelledby="hero-flip-action" aria-describedby="hero-phrase"
      onClick={event => {
        event.currentTarget.focus({ preventScroll: true })
        interacted.current = true
        setPressed(previous => !previous)
      }}>
      <span className={styles.cardLabel}>Flashcard · Viagem</span>
      <strong id="hero-phrase" lang={translated ? 'pt-BR' : 'en'} aria-live="polite">
        {translated ? 'Este lugar está ocupado?' : 'Is this seat taken?'}
      </strong>
      <span id="hero-flip-action" className={styles.cardHint}>{translated ? 'Voltar ao inglês' : 'Revelar tradução'} <span aria-hidden="true">↻</span></span>
    </button>
    <button type="button" data-playing={sound === 'playing'} className={styles.listenPhrase} onClick={playPhrase}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 9h4l5-4v14l-5-4H3z" />
        <path className={styles.soundWave} d="M16 9a5 5 0 0 1 0 6" />
        <path className={styles.soundWave} d="M19 6a9 9 0 0 1 0 12" />
      </svg>
      <span aria-live="polite">{sound === 'playing' ? 'Reproduzindo…' : sound === 'error' ? 'Tentar ouvir de novo' : 'Ouvir frase'}</span>
    </button>
    <audio ref={audio} src="/brand/is-this-seat-taken-siren.mp3" preload="none"
      onPlaying={() => setSound('playing')} onPause={() => setSound('ready')} onWaiting={() => setSound('ready')} onEnded={() => setSound('ready')} onError={() => setSound('error')} />
  </div>
}
