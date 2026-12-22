'use client'
import { useEffect } from 'react'
/** Taps by itself, and writes on the page how long frames take. */
export function Tap({ rate, secs }: { rate: number; secs: number }) {
  useEffect(() => {
    const b = document.querySelector<HTMLButtonElement>('.kb-hit')!
    let n = 0, t: ReturnType<typeof setInterval>
    const start = setTimeout(() => {
      t = setInterval(() => {
        const r = b.getBoundingClientRect(), x = r.left + r.width * (n % 2 ? 0.3 : 0.7), y = r.top + 200
        const o = { pointerId: 20 + (n % 2), pointerType: 'touch', clientX: x, clientY: y, bubbles: true }
        b.dispatchEvent(new PointerEvent('pointerdown', o)); b.dispatchEvent(new PointerEvent('pointerup', o))
        if (++n >= rate * secs) clearInterval(t)
      }, 1000 / rate)
    }, 3500)
    return () => { clearTimeout(start); clearInterval(t) }
  }, [rate, secs])
  return null
}
