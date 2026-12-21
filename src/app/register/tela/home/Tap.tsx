'use client'
import { useEffect } from 'react'
import CharacterAvatar from '@/features/profile/components/CharacterAvatar'
import { KIVORA_CHARACTERS } from '@/features/profile/characters/characters'
import { composeGesture, readParts, type Gesture } from '@/features/profile/characters/figureActs'
export function Tap({ rate, secs }: { rate: number; secs: number }) {
  useEffect(() => {
    const b = document.querySelector<HTMLButtonElement>('.kb-hit')!
    let n = 0
    const start = setTimeout(() => {
      b.scrollIntoView({ block: 'end' })
      const t = setInterval(() => {
        const r = b.getBoundingClientRect(), x = r.left + r.width * (n % 2 ? 0.3 : 0.7), y = r.top + 200
        const o = { pointerId: 20 + (n % 2), pointerType: 'touch', clientX: x, clientY: y, bubbles: true }
        b.dispatchEvent(new PointerEvent('pointerdown', o)); b.dispatchEvent(new PointerEvent('pointerup', o))
        document.title = 'taps ' + n
        if (++n >= rate * secs) clearInterval(t)
      }, 1000 / rate)
    }, 1500)
    return () => clearTimeout(start)
  }, [rate, secs])
  return null
}
/** Every character frozen at the same moment of its act. */
export function Cast({ at, g }: { at: number; g: Gesture }) {
  useEffect(() => {
    document.querySelectorAll<SVGSVGElement>(`#c${String(at).replace('.', '_')} svg`).forEach((svg) => { composeGesture(g, svg.dataset.figure as never, readParts(svg)).pause(at) })
  }, [at, g])
  return <div id={`c${String(at).replace('.', '_')}`} style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 14, padding: 20 }}>{KIVORA_CHARACTERS.map((c) => <CharacterAvatar key={c.id} character={c.id} />)}</div>
}

export function To({ sel }: { sel: string }) {
  useEffect(() => { const t = setTimeout(() => document.querySelector(sel)?.scrollIntoView({ block: 'center' }), 600); return () => clearTimeout(t) }, [sel])
  return null
}
