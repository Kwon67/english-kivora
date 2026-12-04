import type { ReactNode } from 'react'
import type { SceneName } from '@/components/landing/kivora/Scenery'
import RiseWords from '@/components/landing/kivora/RiseWords'
import landing from '@/components/landing/kivora/KivoraLanding.module.css'
import GranolaFrame from '@/components/public/granola/GranolaFrame'
import GranolaStage from '@/components/public/granola/GranolaStage'
import styles from '@/components/public/granola/Granola.module.css'

/** Sign-in pages in the landing's look: the form sits in a paper window over a painted scene, an English word floating by. */
export default function AuthShell({ title, eyebrow, description, children, scene = 'dawn', sticker, current }: {
  title: string
  eyebrow: string
  description: ReactNode
  children: ReactNode
  scene?: SceneName
  sticker?: { en: string; pt: string }
  current?: '/login' | '/register'
}) {
  return (
    <GranolaFrame current={current}>
      <GranolaStage scene={scene} sticker={sticker} labelledBy="auth-title">
        <p className={landing.kicker}>{eyebrow}</p>
        <h1 id="auth-title" className={styles.title}><RiseWords text={title} /></h1>
        <div className={styles.description}>{description}</div>
        <div className={styles.fields}>{children}</div>
      </GranolaStage>
    </GranolaFrame>
  )
}
