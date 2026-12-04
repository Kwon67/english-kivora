import type { ReactNode } from 'react'
import Scenery, { type SceneName } from '@/components/landing/kivora/Scenery'
import landing from '@/components/landing/kivora/KivoraLanding.module.css'
import PhraseSticker from './PhraseSticker'
import styles from './Granola.module.css'

/** A paper window over one of the landing's painted scenes, the way the landing signs off. */
export default function GranolaStage({ scene, sticker, children, variant = 'form', labelledBy }: {
  scene: SceneName
  sticker?: { en: string; pt: string }
  children: ReactNode
  variant?: 'form' | 'doc' | 'card'
  labelledBy?: string
}) {
  return (
    <section className={`${landing.final} ${styles.stage}`} data-variant={variant} aria-labelledby={labelledBy}>
      <Scenery name={scene} />
      {sticker && <PhraseSticker {...sticker} />}
      <div className={`${landing.finalWindow} ${styles.window}`}>
        <div className={landing.windowBar} aria-hidden="true"><i /><i /><i /></div>
        {children}
      </div>
    </section>
  )
}
