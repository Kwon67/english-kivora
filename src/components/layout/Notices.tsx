'use client'

import { usePathname } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { Toaster, toast } from 'sonner'
import { placeNotice } from '@/lib/noticePlacement'

/** A plain line icon that draws itself in. The word before it is what a screen reader hears, so colour is never the only cue. */
function NoticeIcon({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <>
      {label ? <span className="sr-only">{label}: </span> : null}
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {children}
      </svg>
    </>
  )
}

const icons = {
  success: <NoticeIcon><path pathLength={1} d="M4.5 12.8 9.6 18 19.5 6.6" /></NoticeIcon>,
  error: <NoticeIcon label="Atenção"><circle pathLength={1} cx="12" cy="12" r="9" /><path pathLength={1} d="M12 7.4v5.4" /><path pathLength={1} d="M12 16.4v.1" /></NoticeIcon>,
  warning: <NoticeIcon label="Atenção"><path pathLength={1} d="M12 4 21 19.5H3Z" /><path pathLength={1} d="M12 10v4.2" /><path pathLength={1} d="M12 16.9v.1" /></NoticeIcon>,
  info: <NoticeIcon><circle pathLength={1} cx="12" cy="12" r="9" /><path pathLength={1} d="M12 11.2v5.2" /><path pathLength={1} d="M12 7.6v.1" /></NoticeIcon>,
  loading: <NoticeIcon><path className="k-notice-spin" d="M12 3.5a8.5 8.5 0 1 1-8.5 8.5" /></NoticeIcon>,
  close: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden><path d="m7 7 10 10M17 7 7 17" /></svg>,
}

/** Every short notice in the site comes through here (lib/toast.ts opens them, notice.css dresses them). */
export default function Notices() {
  const pathname = usePathname()

  // A notice that outlives its page, or a turned phone, finds its place again.
  useEffect(() => {
    const again = () => { if (toast.getToasts().length > 0) placeNotice() }
    const timer = setTimeout(again, 360)
    window.addEventListener('resize', again)
    return () => { clearTimeout(timer); window.removeEventListener('resize', again) }
  }, [pathname])

  return (
    <Toaster
      position="top-center"
      swipeDirections={['top', 'left', 'right']}
      visibleToasts={3}
      gap={10}
      closeButton
      icons={icons}
      containerAriaLabel="Avisos"
      toastOptions={{ closeButtonAriaLabel: 'Fechar aviso', classNames: { toast: 'kivora-toast' } }}
    />
  )
}
