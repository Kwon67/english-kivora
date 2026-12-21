import { gsap } from '@/lib/gsap'
import { composeGesture, readParts, type Gesture } from './figureActs'
import type { KivoraCharacterId } from './characters'

export type LifeOptions = {
  /** Small gestures of its own while on screen, with rests in between. Off: it only moves when asked. */
  idle?: boolean
  /** What it does the first time it is seen. */
  entrance?: Gesture | null
  entranceDelay?: number
  /** The eyes go to the finger or the cursor. */
  watch?: boolean
}
export type Life = { play: (gesture: Gesture) => void; destroy: () => void }

const IDLE: Gesture[] = ['blink', 'glance', 'ears', 'tilt', 'blink', 'signature']
/** Rounds without anyone touching the page before it settles for good. Any touch starts the count again. */
const IDLE_ROUNDS = 9

/**
 * Gives one character a small life of its own. Nothing loops: each gesture is a short timeline with a rest after it,
 * everything stops when the figure leaves the screen or the tab is hidden, and with nobody around it falls still.
 * Under prefers-reduced-motion it does nothing at all.
 */
export function bringToLife(svg: SVGSVGElement, character: KivoraCharacterId, options: LifeOptions = {}): Life {
  const { idle = false, entrance = 'blink', entranceDelay = 0, watch = idle } = options
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return { play() {}, destroy() {} }

  const get = readParts(svg)
  let current: gsap.core.Timeline | undefined
  let pause: gsap.core.Tween | undefined
  let seen = false
  let onScreen = false
  let round = 0

  const home = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 }
  function play(gesture: Gesture) {
    if (!onScreen && gesture !== 'arrive') return
    pause?.kill()
    if (current?.isActive()) {
      // Cut short: every part goes home from wherever it is, while the new gesture takes over.
      current.kill()
      const moved = [...svg.querySelectorAll('[data-p], [data-c]')].filter((part) => part.getAttribute('transform') && (part as SVGElement).dataset.p !== 'page')
      gsap.to(moved, { ...home, duration: 0.18, ease: 'power2.out', overwrite: 'auto' })
      gsap.set(get('page'), { opacity: 0, scaleX: 1 })
      current = gsap.timeline({ onComplete: rest }).add(composeGesture(gesture, character, get), 0.19)
      return
    }
    current = composeGesture(gesture, character, get).eventCallback('onComplete', rest)
  }
  function rest() {
    if (!idle || !onScreen || round >= IDLE_ROUNDS) return
    const next = IDLE[round % IDLE.length]
    pause = gsap.delayedCall(2.4 + Math.random() * 2.8, () => { round += 1; play(next) })
  }

  // It waits under the edge from the first moment, so it never shows, hides and comes up again.
  if (entrance === 'arrive') gsap.set(get('figure'), { y: 78 })
  svg.dataset.awake = ''

  const observer = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting
    if (!onScreen) { pause?.kill(); current?.pause(); return }
    if (!seen) {
      seen = true
      if (entrance) current = gsap.timeline({ delay: entranceDelay, onComplete: rest }).add(composeGesture(entrance, character, get))
      else rest()
    } else if (current && current.progress() < 1) current.resume()
    else rest()
  }, { threshold: 0.35 })
  observer.observe(svg)

  let box: DOMRect | null = null
  const dropBox = () => { box = null }
  const gaze = (x: number, y: number) => gsap.to(get('look'), { x, y, duration: 0.35, ease: 'power3.out', overwrite: 'auto' })
  let back: gsap.core.Tween | undefined
  function follow(event: PointerEvent) {
    if (!onScreen) return
    if (round >= IDLE_ROUNDS) { round = 0; if (!current?.isActive()) rest() } else round = Math.min(round, 3)
    if (current?.isActive()) return
    box ??= svg.getBoundingClientRect()
    const dx = event.clientX - (box.left + box.width / 2)
    const dy = event.clientY - (box.top + box.height / 2)
    const reach = Math.min(1, Math.hypot(dx, dy) / 160) / (Math.hypot(dx, dy) || 1)
    gaze(dx * reach * 2.5, dy * reach * 1.9)
    back?.kill()
    back = gsap.delayedCall(1.6, () => { if (!current?.isActive()) gaze(0, 0) })
  }
  const listening = new AbortController()
  if (watch) {
    const passive = { passive: true, signal: listening.signal }
    window.addEventListener('pointermove', follow, passive)
    window.addEventListener('pointerdown', follow, passive)
    window.addEventListener('scroll', dropBox, passive)
    window.addEventListener('resize', dropBox, passive)
  }

  return {
    play(gesture) { round = 0; play(gesture) },
    destroy() {
      listening.abort()
      observer.disconnect()
      pause?.kill()
      back?.kill()
      current?.kill()
      gsap.killTweensOf([...svg.querySelectorAll('[data-p], [data-c]')])
    },
  }
}
