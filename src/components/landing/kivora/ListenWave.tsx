'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Pause, Play } from 'lucide-react'
import styles from './KivoraLanding.module.css'
import { landingTrack } from './landingTrack'

const phrase = 'Is this seat taken?'
const recording = '/brand/is-this-seat-taken-siren.mp3'
const bars = Array.from({ length: 28 }, (_, index) => {
  // Louder in the middle, like a voice; each bar on its own clock so the pattern never visibly repeats.
  const center = 1 - Math.abs(index - 13.5) / 14
  return {
    height: `${18 + ((index * 37) % 62)}%`,
    style: {
      '--d': `${(.62 + ((index * 53) % 70) / 100).toFixed(2)}s`,
      '--w': `-${(((index * 29) % 100) / 100 * 1.3).toFixed(2)}s`,
      '--lo': (.22 + (1 - center) * .25).toFixed(2),
      '--s': `${(.26 + ((index * 17) % 20) / 100).toFixed(2)}s`,
      '--sw': `-${(((index * 41) % 100) / 100 * .5).toFixed(2)}s`,
    } as CSSProperties,
  }
})

export default function ListenWave() {
  const [speaking, setSpeaking] = useState(false)
  const audio = useRef<HTMLAudioElement>(null)

  // The phrase plays from its recording (the same file the flashcard above uses), not from the browser's speech
  // engine: that engine keeps one queue for the whole page and can play another utterance or go silent after a cancel.
  useEffect(() => {
    const player = audio.current
    return () => player?.pause()
  }, [])

  function stop() {
    const player = audio.current
    if (player) { player.pause(); player.currentTime = 0 }
    setSpeaking(false)
  }

  async function listen() {
    if (speaking) return stop()
    const player = audio.current
    if (!player) return
    landingTrack('audio_play', { where: 'recursos' })
    setSpeaking(true)
    try {
      if (player.error) player.load()
      player.currentTime = 0
      await player.play()
    } catch {
      setSpeaking(false)
    }
  }

  return (
    <div className={styles.visualWave} data-speaking={speaking || undefined}>
      {bars.map((bar, index) => (
        <i key={index} style={{ height: bar.height, ...bar.style }}><b /></i>
      ))}
      <button type="button" className={styles.waveListen} onClick={listen} aria-pressed={speaking} aria-label={`Ouvir a frase ${phrase}`}>
        <span className={styles.waveIcon} aria-hidden="true">{speaking ? <Pause /> : <Play />}</span>
        <span lang="en">{phrase}</span>
      </button>
      <audio ref={audio} src={recording} preload="none" onEnded={() => setSpeaking(false)} onError={() => setSpeaking(false)} />
    </div>
  )
}
