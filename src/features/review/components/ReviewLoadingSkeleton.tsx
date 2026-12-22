'use client'

import { useSyncExternalStore } from 'react'
import WaitingScene from '@/components/loading/WaitingScene'
import { DEFAULT_MATE, mateFromCookies } from '@/lib/mateCookie'

const never = () => () => {}

/** The review's wait while a session is fetched on the page: the same scene as the route's own loading screen. */
export default function ReviewLoadingSkeleton({ label = 'Preparando revisão...' }: { label?: string }) {
  const character = useSyncExternalStore(never, () => mateFromCookies(document.cookie), () => DEFAULT_MATE)
  return (
    <div className="gm k-loading" role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      <header aria-hidden="true">
        <p className="k-bar k-bar--badge" />
        <p className="k-bar k-bar--title" />
        <p className="k-bar k-bar--title k-bar--mark" />
      </header>
      <WaitingScene character={character} />
    </div>
  )
}
