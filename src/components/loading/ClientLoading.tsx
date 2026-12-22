'use client'

import { useSyncExternalStore } from 'react'
import WaitingScene from './WaitingScene'
import { DEFAULT_MATE, mateFromCookies } from '@/lib/mateCookie'

const never = () => () => {}

/** PageLoading for a page that is still getting ready in the browser: the same scene, in the same place. */
export default function ClientLoading({ label }: { /** What a screen reader hears. */ label: string }) {
  const character = useSyncExternalStore(never, () => mateFromCookies(document.cookie), () => DEFAULT_MATE)
  return (
    <div className="k-loading" role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      <WaitingScene character={character} />
    </div>
  )
}
