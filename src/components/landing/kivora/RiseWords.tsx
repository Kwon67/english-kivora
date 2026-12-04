import type { CSSProperties } from 'react'
import styles from './KivoraLanding.module.css'

/** Words that rise out of their own line on first paint. Plain CSS, so the title shows up without waiting for scripts. */
export default function RiseWords({ text, from = 0 }: { text: string; from?: number }) {
  const words = text.split(' ')
  return words.map((word, index) => (
    <span key={index}>
      <span className={styles.riseWord}><span style={{ '--i': from + index } as CSSProperties}>{word}</span></span>
      {index < words.length - 1 && ' '}
    </span>
  ))
}
