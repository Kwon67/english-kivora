'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import landing from '@/components/landing/kivora/KivoraLanding.module.css'
import styles from './Granola.module.css'

/** Copies the address and says so in place, then settles back. */
export default function CopyEmail({ email }: { email: string }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(email)
    } catch {
      return
    }
    setCopied(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 2200)
  }

  return (
    <button type="button" className={`${landing.ghost} ${styles.copy}`} data-copied={copied || undefined} onClick={copy}>
      <span className={styles.copyIcons} aria-hidden="true"><Copy size={17} strokeWidth={1.9} /><Check size={17} strokeWidth={2.2} /></span>
      <span aria-live="polite">{copied ? 'Copiado!' : 'Copiar e-mail'}</span>
    </button>
  )
}
