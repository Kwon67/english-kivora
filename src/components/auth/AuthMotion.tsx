'use client'

import { useEffect } from 'react'

/**
 * The one scripted touch on the sign-in pages: under a mouse, a soft light follows the pointer across the form's
 * sheet and the glows behind the page lean a little the same way. Each frame comes from requestAnimationFrame, so
 * it lands on the screen's own refresh (60, 90 or 120 Hz), and the easing is measured in milliseconds rather than
 * frames, so a 120 Hz screen moves exactly as far as a 60 Hz one, only smoother. Only transforms are written.
 */
export default function AuthMotion() {
  // A page reached through the login and sign-up morph skips its entrance (see AuthSwitchLink). Once that entrance
  // would have ended, the mark goes, so the next way in plays it again. Changing the delay never restarts it.
  useEffect(() => {
    const html = document.documentElement
    const mark = html.dataset.authSwitch
    if (mark === undefined) return
    const clear = () => { if (html.dataset.authSwitch === mark) delete html.dataset.authSwitch }
    const timer = window.setTimeout(clear, 2200)
    return () => { window.clearTimeout(timer); clear() }
  }, [])

  useEffect(() => {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)')
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    const card = document.querySelector<HTMLElement>('[data-auth-card]')
    const spot = card?.querySelector<HTMLElement>('[data-auth-spot]')
    const ambient = document.querySelector<HTMLElement>('[data-auth-ambient]')
    if (!card || !spot || !finePointer.matches || calm.matches || document.documentElement.classList.contains('kivora-landing-lite')) return

    const at = { x: 0, y: 0, lean: 0, tilt: 0 }
    const to = { x: 0, y: 0, lean: 0, tilt: 0 }
    let frame = 0
    let last = 0

    const paint = (time: number) => {
      const step = last ? Math.min(time - last, 64) : 16
      last = time
      // Exponential easing on real time: the same glide at any refresh rate.
      const k = 1 - Math.exp(-step / 110)
      let moving = false
      for (const key of ['x', 'y', 'lean', 'tilt'] as const) {
        at[key] += (to[key] - at[key]) * k
        if (Math.abs(to[key] - at[key]) > .1) moving = true
      }
      spot.style.transform = `translate3d(${at.x}px, ${at.y}px, 0)`
      if (ambient) ambient.style.transform = `translate3d(${at.lean}px, ${at.tilt}px, 0)`
      frame = moving ? requestAnimationFrame(paint) : 0
      if (!moving) last = 0
    }
    const wake = () => { if (!frame) frame = requestAnimationFrame(paint) }

    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const box = card.getBoundingClientRect()
      to.x = event.clientX - box.left
      to.y = event.clientY - box.top
      to.lean = (event.clientX / window.innerWidth - .5) * -28
      to.tilt = (event.clientY / window.innerHeight - .5) * -20
      wake()
    }
    const enter = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const box = card.getBoundingClientRect()
      // Start the light where the pointer came in, so it never sweeps across from a corner.
      at.x = to.x = event.clientX - box.left
      at.y = to.y = event.clientY - box.top
      card.dataset.lit = ''
      wake()
    }
    const leave = () => { delete card.dataset.lit }

    window.addEventListener('pointermove', move, { passive: true })
    card.addEventListener('pointerenter', enter)
    card.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      card.removeEventListener('pointerenter', enter)
      card.removeEventListener('pointerleave', leave)
      delete card.dataset.lit
    }
  }, [])

  return null
}
