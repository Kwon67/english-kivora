import type { ReactNode } from 'react'
import RiseWords from '@/components/landing/kivora/RiseWords'
import landing from '@/components/landing/kivora/KivoraLanding.module.css'
import styles from './Granola.module.css'

/** The landing's opening, sized for an inner page: a kicker, a serif title that rises word by word and one line under it. */
export default function GranolaHero({ kicker, title, children, id = 'page-title' }: { kicker: string; title: string; children?: ReactNode; id?: string }) {
  return (
    <header className={styles.hero}>
      <p className={landing.kicker}>{kicker}</p>
      <h1 id={id}><RiseWords text={title} /></h1>
      {children && <div className={styles.lead}>{children}</div>}
    </header>
  )
}
