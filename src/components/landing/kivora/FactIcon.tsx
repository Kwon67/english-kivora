import type { CSSProperties } from 'react'
import styles from './KivoraLanding.module.css'

export type FactIconKind = 'levels' | 'voice' | 'review' | 'blitz' | 'audio' | 'free'

/*
 * One dry line icon per fact on the dark band. Every stroke has pathLength 1, so CSS can draw it in with
 * stroke-dashoffset once the band arrives (LandingMotion arms it). Without motion the icons are simply drawn.
 * Pieces that move after the drawing say what the fact means: the dot climbs to the top of the stairs, the clock
 * hand turns once, the sound bars talk for a few seconds, the bolt flashes.
 */
export default function FactIcon({ kind }: { kind: FactIconKind }) {
  return (
    <svg className={styles.factIcon} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      {kind === 'levels' && <>
        <path data-draw pathLength={1} d="M4 27h6v-6h6v-6h6V9h6" />
        <circle data-pop cx="25" cy="4.6" r="2" />
      </>}
      {kind === 'voice' && <>
        <path data-draw pathLength={1} d="M7 6h18a3.5 3.5 0 0 1 3.5 3.5v10A3.5 3.5 0 0 1 25 23H15l-6.5 5v-5H7a3.5 3.5 0 0 1-3.5-3.5v-10A3.5 3.5 0 0 1 7 6z" />
        {[11, 16, 21].map((cx, index) => <circle key={cx} data-pop cx={cx} cy="14.5" r="1.5" style={{ '--d': `${index * 90}ms` } as CSSProperties} />)}
      </>}
      {kind === 'review' && <>
        <circle data-draw pathLength={1} cx="16" cy="16" r="12.5" />
        <path data-draw pathLength={1} d="M16 16l5 3" />
        <path data-spin d="M16 16V8" />
      </>}
      {kind === 'blitz' && <path data-draw data-flash pathLength={1} d="M18.5 3 7 18h8l-2 11 12-16h-8l1.5-10z" />}
      {kind === 'audio' && [[6, 13, 19], [11, 9, 23], [16, 5, 27], [21, 10, 22], [26, 13.5, 18.5]].map(([x, top, bottom], index) => (
        <path key={x} data-draw data-wave pathLength={1} d={`M${x} ${top}V${bottom}`} style={{ '--w': `${index * 110}ms` } as CSSProperties} />
      ))}
      {kind === 'free' && <>
        <path data-draw pathLength={1} d="M5.5 14h21v13a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 27z" />
        <path data-draw pathLength={1} d="M3.5 9.5h25V14h-25z" />
        <path data-draw pathLength={1} d="M16 9.5v19" />
        <path data-draw pathLength={1} d="M16 9.5c-1.6-4.6-7.6-5.4-7.2-2 .3 2 4.6 2 7.2 2zm0 0c1.6-4.6 7.6-5.4 7.2-2-.3 2-4.6 2-7.2 2z" />
      </>}
    </svg>
  )
}
