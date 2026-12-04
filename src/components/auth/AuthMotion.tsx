'use client'

import { useEffect } from 'react'

/**
 * The one scripted touch on the sign-in pages: under a mouse, the form's sheet leans a few degrees toward the
 * pointer and lifts a little, like a card picked up off the paper. Each frame comes from requestAnimationFrame, so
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
    const tilt = document.querySelector<HTMLElement>('[data-auth-tilt]')
    if (!tilt || !finePointer.matches || calm.matches || document.documentElement.classList.contains('kivora-landing-lite')) return

    // Degrees of lean and pixels of lift, eased toward where the pointer is.
    const at = { x: 0, y: 0, lift: 0 }
    const to = { x: 0, y: 0, lift: 0 }
    let frame = 0
    let last = 0

    const paint = (time: number) => {
      const step = last ? Math.min(time - last, 64) : 16
      last = time
      // Exponential easing on real time: the same glide at any refresh rate.
      const k = 1 - Math.exp(-step / 140)
      let moving = false
      for (const key of ['x', 'y', 'lift'] as const) {
        at[key] += (to[key] - at[key]) * k
        if (Math.abs(to[key] - at[key]) > .01) moving = true
      }
      tilt.style.transform = `perspective(1400px) rotateX(${at.y.toFixed(3)}deg) rotateY(${at.x.toFixed(3)}deg) translate3d(0, ${at.lift.toFixed(2)}px, 0)`
      frame = moving ? requestAnimationFrame(paint) : 0
      if (!moving) last = 0
    }
    const wake = () => { if (!frame) frame = requestAnimationFrame(paint) }

    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const box = tilt.getBoundingClientRect()
      const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom
      if (inside) {
        to.x = ((event.clientX - box.left) / box.width - .5) * 5
        to.y = ((event.clientY - box.top) / box.height - .5) * -4
        to.lift = -4
      } else {
        to.x = to.y = to.lift = 0
      }
      wake()
    }
    const leave = () => { to.x = to.y = to.lift = 0; wake() }

    window.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
      tilt.style.transform = ''
    }
  }, [])

  return null
}
