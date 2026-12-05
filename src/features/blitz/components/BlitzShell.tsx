'use client'

import { publicFonts } from '@/components/public/publicFonts'
import type { ReactNode } from 'react'
import { blitzShell } from '@/features/blitz/lib/blitzUi'

/**
 * Every Blitz screen (lobby, ranking, match) sits on the landing's flat paper. The colours come from the
 * workspace tokens remapped in granola-app.css, so nothing here re-tints them.
 */
export default function BlitzShell({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`${blitzShell} ${publicFonts} ${className}`.trim()} data-granola="blitz">
      <div className="relative z-10 mx-auto w-full min-w-0 max-w-5xl">{children}</div>
    </div>
  )
}
