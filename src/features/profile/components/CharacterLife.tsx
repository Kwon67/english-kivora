'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { bringToLife, type LifeOptions } from '@/features/profile/characters/bringToLife'
import type { Gesture } from '@/features/profile/characters/figureActs'
import { isKivoraCharacterId } from '@/features/profile/characters/characters'

type CharacterLifeProps = Omit<LifeOptions, 'watch'> & {
  /** A CharacterAvatar or a CharacterFigure. The drawing can stay on the server. */
  children: ReactNode
  className?: string
  /** What it does when the pointer, the finger or the keyboard reaches the link or button around it. */
  onReach?: Gesture
}

/** Wraps a character and lets it move: see bringToLife. The drawing itself is untouched, and complete without this. */
export default function CharacterLife({ children, className, idle, entrance, entranceDelay, onReach }: CharacterLifeProps) {
  const root = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const element = root.current
    const svg = element?.querySelector<SVGSVGElement>('svg[data-figure]')
    const character = svg?.dataset.figure
    if (!element || !svg || !isKivoraCharacterId(character)) return
    const life = bringToLife(svg, character, { idle, entrance, entranceDelay })
    const host = onReach ? element.closest<HTMLElement>('a, button') : null
    const listening = new AbortController()
    let last = 0
    const reach = () => {
      if (!onReach || performance.now() - last < 900) return
      last = performance.now()
      life.play(onReach)
    }
    for (const type of ['pointerenter', 'pointerdown', 'focusin']) host?.addEventListener(type, reach, { passive: true, signal: listening.signal })
    return () => { listening.abort(); life.destroy() }
  }, [idle, entrance, entranceDelay, onReach])

  return <span ref={root} className={className} aria-hidden="true">{children}</span>
}
