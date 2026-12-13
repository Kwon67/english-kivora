import styles from './KivoraLanding.module.css'

/** The plan list's check mark as one stroke (pathLength 1), so the pricing cards can draw each one in as they land. */
export default function DrawCheck() {
  return (
    <svg className={styles.planCheck} width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path pathLength={1} d="M4.5 12.5 9.5 17.5 19.5 6.5" />
    </svg>
  )
}
