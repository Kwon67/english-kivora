import type { ReactNode } from 'react'
import styles from './Granola.module.css'

/** The body of an inner page, straight on the paper under its hero: no scenery, no window chrome. */
export default function GranolaStage({ children, variant = 'doc', labelledBy }: {
  children: ReactNode
  variant?: 'doc' | 'card'
  labelledBy?: string
}) {
  return <section className={styles.stage} data-variant={variant} aria-labelledby={labelledBy}>{children}</section>
}
