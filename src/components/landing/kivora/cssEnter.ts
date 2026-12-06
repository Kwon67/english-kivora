import { ScrollTrigger } from '@/lib/gsap'

type EnterOptions = {
  /** Transform the elements start from, e.g. `translate3d(0, 34px, 0)`. */
  from: string
  /** Opacity the elements start from; leave out to keep them opaque. */
  opacity?: number
  duration: number
  ease: string
  stagger?: number
  /** Seconds to wait before the first element moves. */
  delay?: number
  /** Transform the elements end on; leave out to end where the stylesheet puts them. Give the same functions as `from` for 3D moves. */
  to?: string
  origin?: string
  trigger: Element
  /** When to play, as `top N%`: the trigger's top crossing N% of the viewport height. */
  start: string
  onDone?: () => void
}

export const easeOutExpo = 'cubic-bezier(.16, 1, .3, 1)'
export const easeOutCubic = 'cubic-bezier(.22, 1, .36, 1)'

export const startLine = (start: string) => {
  const percent = /(\d+(?:\.\d+)?)%\s*$/.exec(start)
  return window.innerHeight * (percent ? Number(percent[1]) : 100) / 100
}

type HoldOptions = Omit<EnterOptions, 'trigger' | 'start'>

/**
 * The start pose of a browser-run entrance, held on its first frame until `play` is called. `cssEnter` uses it with
 * a ScrollTrigger; a batch (ScrollTrigger.batch) uses it directly so it can decide the order and delay at play time.
 * `play(extra)` adds `extra` seconds to every element's delay, which lets a batch line its arrivals up one after another.
 */
export function holdEnter(targets: Array<HTMLElement | SVGElement>, options: HoldOptions) {
  const { from, to, opacity, duration, ease, stagger = 0, delay: wait = 0, origin, onDone } = options
  if (!targets.length || typeof Element.prototype.animate !== 'function') return { play: () => {}, cancel: () => {} }

  const animations: Animation[] = []
  targets.forEach((element, index) => {
    const timing = { delay: (wait + stagger * index) * 1000, fill: 'backwards' as const }
    const settled = getComputedStyle(element)
    const end = { transform: to ?? settled.transform, opacity: settled.opacity }
    if (origin) element.style.transformOrigin = origin
    animations.push(element.animate([{ transform: from }, { transform: end.transform }], { ...timing, duration: duration * 1000, easing: ease }))
    if (opacity !== undefined) {
      animations.push(element.animate([{ opacity }, { opacity: end.opacity }], { ...timing, duration: duration * 600, easing: 'ease-out' }))
    }
  })
  // Held on the first frame until play.
  for (const animation of animations) animation.pause()

  const restoreOrigin = () => { if (origin) for (const element of targets) element.style.transformOrigin = '' }
  Promise.all(animations.map(animation => animation.finished)).then(() => { restoreOrigin(); onDone?.() }, () => {})

  return {
    play: (extra = 0) => {
      for (const animation of animations) {
        if (extra && animation.effect) animation.effect.updateTiming({ delay: Number(animation.effect.getTiming().delay ?? 0) + extra * 1000 })
        animation.play()
      }
    },
    cancel: () => {
      for (const animation of animations) animation.cancel()
      restoreOrigin()
    },
  }
}

/**
 * A one-time entrance played by the browser's own animation engine (Web Animations) instead of a JS tween.
 *
 * Why this shape:
 * - Safari on iPhone runs requestAnimationFrame at 60 Hz even on 120 Hz screens; transform and opacity
 *   animations handed to the browser run on the compositor at the screen's full rate.
 * - The start pose is a paused animation held on its first frame, created in the same task that sets the page up,
 *   so the browser never has to notice a style change to start it. (The earlier version flipped inline styles and
 *   relied on a CSS transition catching the change two frames later; Safari can coalesce that and jump straight to
 *   the end, which reads as a flash and then a pop.)
 * - When the animation ends it simply stops applying: no inline styles to clean up, no layer to drop afterwards.
 * - Something already on screen at setup (a reload that kept the scroll, a rotated phone) is left as it is,
 *   because hiding what the reader is looking at and playing it again is exactly the flash we are avoiding.
 *
 * ScrollTrigger only decides when to start. Returns a cleanup that drops the animations.
 */
export function cssEnter(targets: Array<HTMLElement | SVGElement>, options: EnterOptions) {
  const { trigger, start, onDone, ...hold } = options
  if (!targets.length || typeof Element.prototype.animate !== 'function') return () => {}
  if (trigger.getBoundingClientRect().top <= startLine(start)) {
    onDone?.()
    return () => {}
  }

  const held = holdEnter(targets, { ...hold, onDone })
  const watch = ScrollTrigger.create({ trigger, start, once: true, onEnter: () => held.play() })

  return () => {
    watch.kill()
    held.cancel()
  }
}
