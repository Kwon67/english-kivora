import './waiting.css'
import { cookies } from 'next/headers'
import { MATE_COOKIE, readMate } from '@/lib/mateCookie'
import WaitingScene from './WaitingScene'

/**
 * The loading screen of the learning space: the learner's character and an hourglass, straight on the page, centred in
 * what is free between the top bar and the dock. It never holds anything back: the page replaces it as soon as it is ready.
 */
export default async function PageLoading({ label }: { /** What a screen reader hears. */ label: string }) {
  const character = readMate((await cookies()).get(MATE_COOKIE)?.value)
  return (
    <div className="k-loading" role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      <WaitingScene character={character} />
    </div>
  )
}
