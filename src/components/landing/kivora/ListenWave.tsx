'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Pause, Play } from 'lucide-react'
import styles from './KivoraLanding.module.css'
import { landingTrack } from './landingTrack'

const phrase = 'Is this seat taken?'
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
  const timer = useRef<number>(undefined)

  useEffect(() => () => {
    window.clearTimeout(timer.current)
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [])

  function stop() {
    window.clearTimeout(timer.current)
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    setSpeaking(false)
  }

  function listen() {
    if (speaking) return stop()
    setSpeaking(true)
    landingTrack('audio_play', { where: 'recursos' })
    // A safety net in case the browser never reports the end of speech.
    timer.current = window.setTimeout(() => setSpeaking(false), 'speechSynthesis' in window ? 6000 : 2600)
    if (!('speechSynthesis' in window)) return
    const utterance = new SpeechSynthesisUtterance(phrase)
    utterance.lang = 'en-US'
    utterance.rate = .92
    utterance.onend = utterance.onerror = () => {
      window.clearTimeout(timer.current)
      setSpeaking(false)
    }
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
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
    </div>
  )
}
