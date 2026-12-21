import type { ReactNode } from 'react'
import styles from './AuthShell.module.css'

/** One sheet of paper on the sign-in pages. With a title it wears the little app window bar. */
export default function AuthSheet({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className={styles.card} data-auth-card data-bare={title ? undefined : ''}>
      {title && <div className={styles.windowBar} aria-hidden="true"><i /><i /><i /><span>Kivora / {title}</span></div>}
      <div className={styles.fields}>{children}</div>
    </div>
  )
}
