'use client'

import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ChevronDown, Mail } from 'lucide-react'
import { googleNotices, type GoogleNotice } from '@/features/auth/lib/googleNotice'
import AuthSheet from './AuthSheet'
import GoogleButton from './GoogleButton'
import styles from './AuthShell.module.css'

/** The footer moves when the page grows or shrinks; let it glide there on a transform instead of jumping. */
function glideFooter(change: () => void) {
  const foot = document.querySelector<HTMLElement>('[data-auth-foot]')
  const before = foot?.getBoundingClientRect().top ?? 0
  change()
  if (!foot || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const distance = before - foot.getBoundingClientRect().top
  if (Math.abs(distance) < 1) return
  foot.animate(
    [{ transform: `translate3d(0, ${distance}px, 0)` }, { transform: 'none' }],
    { duration: 520, easing: 'cubic-bezier(.16, 1, .3, 1)' },
  )
}

/**
 * The two ways into an account. Google is the front door; the e-mail form is a second sheet tucked behind the first,
 * and slides out from under it only when asked for. The slide is a CSS transition on transform and opacity, so it can
 * be reversed mid-way and runs on the compositor.
 */
export default function AuthDoors({ title, googleLabel, emailLabel, next = null, notice: firstNotice = null, startOpen = false, footnote, children }: {
  title: string
  googleLabel: string
  emailLabel: string
  next?: string | null
  notice?: GoogleNotice | null
  startOpen?: boolean
  footnote: ReactNode
  children: ReactNode
}) {
  const drawerId = useId()
  const drawer = useRef<HTMLDivElement>(null)
  const [notice, setNotice] = useState(firstNotice)
  const [open, setOpen] = useState(startOpen)
  // Outlives `open` while the sheet slides back, then takes it out of the page and of the tab order.
  const [present, setPresent] = useState(startOpen)
  // Open from the first paint: the second sheet then lands with the page instead of sliding out.
  const [arriving, setArriving] = useState(startOpen)

  useEffect(() => {
    if (open || !present) return
    let current = true
    const slides = drawer.current?.getAnimations() ?? []
    Promise.allSettled(slides.map(slide => slide.finished)).then(() => {
      if (current) glideFooter(() => flushSync(() => setPresent(false)))
    })
    return () => { current = false }
  }, [open, present])

  function toggle() {
    setArriving(false)
    if (open) { setOpen(false); return }
    glideFooter(() => flushSync(() => setPresent(true)))
    const sheet = drawer.current
    // Reading the box commits the tucked position, so the transition has somewhere to start from.
    sheet?.getBoundingClientRect()
    flushSync(() => setOpen(true))
    if (!sheet?.parentElement) return

    // On a phone the sheet opens below the fold. Bring it up, measured on the parent, which the slide does not move.
    const bottom = sheet.parentElement.getBoundingClientRect().bottom
    const distance = Math.min(bottom + 20 - window.innerHeight, bottom - sheet.offsetHeight - 16)
    if (distance > 0) {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.scrollBy({ top: distance, behavior: calm ? 'auto' : 'smooth' })
    }
    // With touch, focusing would throw the keyboard over the sheet while it is still arriving.
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      sheet.querySelector<HTMLInputElement>('input:not([tabindex="-1"])')?.focus({ preventScroll: true })
    }
  }

  return (
    <div className={styles.doors}>
      <AuthSheet title={title}>
        <GoogleButton label={googleLabel} next={next} onNotice={setNotice} />
        <noscript><p role="alert">Ative o JavaScript para acessar sua conta.</p></noscript>
        {notice && <p key={notice} role={notice === 'failed' || notice === 'busy' ? 'alert' : 'status'} data-testid="google-notice">{googleNotices[notice]}</p>}
        <p className={styles.or} aria-hidden="true"><span>ou</span></p>
        <button
          type="button"
          className={styles.emailDoor}
          onClick={toggle}
          aria-expanded={open}
          aria-controls={drawerId}
          data-testid="email-door"
        >
          <Mail size={18} aria-hidden="true" />
          <span>{emailLabel}</span>
          <ChevronDown className={styles.emailChevron} size={18} aria-hidden="true" />
        </button>
        <div className={styles.footnote}>{footnote}</div>
      </AuthSheet>
      {/* Kept in the page while closed, so password managers know there is a form to fill. */}
      <div id={drawerId} ref={drawer} className={styles.drawer} data-open={open || undefined} data-arriving={arriving || undefined} hidden={!present} inert={!open}>
        <AuthSheet>{children}</AuthSheet>
      </div>
    </div>
  )
}
