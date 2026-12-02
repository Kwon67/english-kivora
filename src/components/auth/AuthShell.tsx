import type { ReactNode } from 'react'
import Image from 'next/image'
import PublicFrame from '@/components/public/PublicFrame'
import styles from '@/components/public/PublicFrame.module.css'

export default function AuthShell({ title, eyebrow, description, children }: {
  title: string
  eyebrow: string
  description: ReactNode
  children: ReactNode
}) {
  return <PublicFrame>
    <div className={styles.split}>
      <div className={styles.art} aria-hidden="true">
        <Image src="/images/hero-reading-girl.svg" alt="" width={809} height={686} unoptimized />
      </div>
      <section aria-labelledby="auth-title">
        <p className={styles.kicker}>{eyebrow}</p>
        <h1 id="auth-title">{title}</h1>
        <div className={styles.description}>{description}</div>
        <div className={styles.fields}>{children}</div>
      </section>
    </div>
  </PublicFrame>
}
