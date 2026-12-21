'use client'

import { useEffect, useRef, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { startGoogleSignIn } from '@/app/google-auth-actions'
import { isInAppBrowser, type GoogleNotice } from '@/features/auth/lib/googleNotice'
import { googleSans } from './googleFont'
import styles from './AuthShell.module.css'

/** The "G" exactly as Google's own button generator exports it. Its size, colours and shape must not change. */
function GoogleMark() {
  return (
    <svg className={styles.googleMark} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

export default function GoogleButton({ label, next = null, onNotice }: {
  label: string
  next?: string | null
  onNotice: (notice: GoogleNotice | null) => void
}) {
  const [pending, setPending] = useState(false)
  const locked = useRef(false)

  // Coming back from Google with the browser's back button can restore this page frozen mid-click.
  useEffect(() => {
    const release = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      locked.current = false
      setPending(false)
    }
    window.addEventListener('pageshow', release)
    return () => window.removeEventListener('pageshow', release)
  }, [])

  async function start() {
    if (locked.current) return
    if (isInAppBrowser(navigator.userAgent)) { onNotice('inApp'); return }
    locked.current = true
    setPending(true)
    onNotice(null)
    const result = await startGoogleSignIn(next).catch(() => null)
    if (result?.ok) {
      window.location.assign(result.url)
      return
    }
    onNotice(result?.notice ?? 'failed')
    locked.current = false
    setPending(false)
  }

  return (
    <button
      type="button"
      className={`${styles.google} ${googleSans.className}`}
      onClick={start}
      aria-busy={pending}
      aria-disabled={pending}
      data-testid="google-sign-in"
    >
      <GoogleMark />
      <span className={styles.googleLabel}>
        <span aria-hidden={pending || undefined}>{label}</span>
        <span aria-hidden={!pending || undefined}>Abrindo o Google</span>
      </span>
      <LoaderCircle className={styles.googleSpinner} size={18} aria-hidden="true" />
    </button>
  )
}
