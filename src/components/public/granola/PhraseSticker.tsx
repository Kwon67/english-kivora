'use client'

import { useState } from 'react'
import landing from '@/components/landing/kivora/KivoraLanding.module.css'
import styles from './Granola.module.css'

/** A floating English word on the scene; a tap shows what it means and a second tap brings the English back. */
export default function PhraseSticker({ en, pt }: { en: string; pt: string }) {
  const [translated, setTranslated] = useState(false)
  return (
    <button type="button" className={`${landing.sticker} ${styles.sticker}`} data-lang={translated ? 'pt' : 'en'}
      onClick={() => setTranslated(value => !value)} aria-label={translated ? `${pt} Toque para ver em inglês.` : `${en} Toque para ver a tradução.`}>
      <span aria-hidden="true"><b lang="en">{en}</b><b>{pt}</b></span>
    </button>
  )
}
