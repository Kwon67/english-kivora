import './waiting.css'
import { cookies } from 'next/headers'
import { MATE_COOKIE, readMate } from '@/lib/mateCookie'
import WaitingScene from './WaitingScene'

type PageLoadingProps = {
  /** What a screen reader hears. */
  label: string
  /** The page's own badge, when it is known before the page is. */
  eyebrow?: string
  /** The page's root classes and area, so the header sits exactly where the real one lands. */
  className?: string
  area?: string
  /** A session on screen (review, lesson) has a progress line where other pages have a title. */
  session?: boolean
  /** Lines under the title. */
  lines?: number
  /** Off where the wait is part of a form (account, settings): the header alone is enough there. */
  mate?: boolean
}

/**
 * The loading screen of the learning space: the page's header in outline and, where the first panel goes, the learner's
 * character waiting (WaitingScene). It fits above the dock and never holds anything back: the page replaces it as soon
 * as it is ready.
 */
export default async function PageLoading({ label, eyebrow, className = '', area, session = false, lines = 2, mate = true }: PageLoadingProps) {
  const character = mate ? readMate((await cookies()).get(MATE_COOKIE)?.value) : null
  return (
    <div className={`gm k-loading ${session ? 'k-loading--session ' : ''}${className}`.trim()} data-granola={area} role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      <header aria-hidden="true">
        {eyebrow ? <p className="gm-eyebrow">{eyebrow}</p> : <p className="k-ghost k-ghost--badge" />}
        {session ? <p className="k-ghost k-ghost--progress" /> : (
          <>
            <p className="k-ghost k-ghost--title" />
            <p className="k-ghost k-ghost--title k-ghost--mark" />
            {Array.from({ length: lines }, (_, index) => <p key={index} className="k-ghost k-ghost--line" />)}
          </>
        )}
      </header>
      {character ? <WaitingScene character={character} /> : null}
    </div>
  )
}
