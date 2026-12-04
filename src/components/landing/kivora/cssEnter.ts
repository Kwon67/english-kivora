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
  /** Transform the elements end on; leave out to end on none. Give the same functions as `from` for 3D moves. */
  to?: string
  origin?: string
  trigger: Element
  start: string
  onDone?: () => void
}

export const easeOutExpo = 'cubic-bezier(.16, 1, .3, 1)'
export const easeOutCubic = 'cubic-bezier(.22, 1, .36, 1)'

/**
 * A one-time entrance played by CSS transitions instead of a JS tween.
 * Safari on iPhone runs requestAnimationFrame at 60 Hz even on 120 Hz screens, so GSAP tweens look stepped
 * next to the 120 Hz scroll; transform and opacity transitions run on the compositor at the screen's full rate.
 * ScrollTrigger only decides when to start. Returns a cleanup that restores the elements.
 */
export function cssEnter(targets: Array<HTMLElement | SVGElement>, options: EnterOptions) {
  const { from, to = '', opacity, duration, ease, stagger = 0, delay: wait = 0, origin, trigger, start, onDone } = options
  let timer = 0
  let frame = 0

  const reset = () => {
    for (const element of targets) {
      element.style.transform = ''
      element.style.opacity = ''
      element.style.transition = ''
      element.style.willChange = ''
      element.style.transformOrigin = ''
    }
  }

  for (const element of targets) {
    element.style.transform = from
    if (opacity !== undefined) element.style.opacity = String(opacity)
    if (origin) element.style.transformOrigin = origin
    element.style.willChange = opacity === undefined ? 'transform' : 'transform, opacity'
  }

  const play = () => {
    targets.forEach((element, index) => {
      const delay = wait + stagger * index
      element.style.transition = `transform ${duration}s ${ease} ${delay}s, opacity ${duration * .6}s ease-out ${delay}s`
    })
    // Two frames: the first paints the start state, the second lets the transition run from it.
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        for (const element of targets) {
          element.style.transform = to
          element.style.opacity = ''
        }
        timer = window.setTimeout(() => { reset(); onDone?.() }, (wait + duration + stagger * targets.length) * 1000 + 120)
      })
    })
  }

  if (!targets.length) return () => {}
  const watch = ScrollTrigger.create({ trigger, start, once: true, onEnter: play })

  return () => {
    watch.kill()
    cancelAnimationFrame(frame)
    window.clearTimeout(timer)
    reset()
  }
}
