'use client'

import { useRef, type ReactNode } from 'react'
import { useScene } from '@/components/scenes/useScene'
import { SCENES, type AdminSceneName } from './adminMotion'

/**
 * Plays one of the admin's scenes over what it wraps, once, when it scrolls into view. The page refreshes its numbers by
 * itself (AdminDashboardRealtime) and that never plays a scene again.
 */
export default function AdminScene({ play, children, className }: { play: AdminSceneName; children: ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null)
  useScene(root, SCENES[play])
  return <div ref={root} className={['ka-scene', className].filter(Boolean).join(' ')} data-scene={play} data-own-motion>{children}</div>
}
