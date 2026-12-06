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

type Job = { targets: Array<HTMLElement | SVGElement>; options: EnterOptions; cancelled: boolean; stop?: () => void }

// Every entrance set up in the same task is measured together, then started together. Done one at a time, each setup
// read layout right after the previous one had written styles, so ~40 entrances cost ~40 forced style and layout passes
// in one long task while the page hydrated (the stutter in the first scroll after load). Batched it is one of each.
let queue: Job[] = []

function flush() {
  const jobs = queue.filter(job => !job.cancelled)
  queue = []

  // 1. Read everything: where each trigger sits and the resting pose of each element.
  const plans = jobs.map(({ targets, options }) => {
    if (options.trigger.getBoundingClientRect().top <= startLine(options.start)) return null
    return targets.map(element => {
      const settled = getComputedStyle(element)
      return { transform: options.to ?? settled.transform, opacity: settled.opacity }
    })
  })

  // 2. Write everything: the held animations, with no layout read in between.
  const started = jobs.map((job, jobIndex) => {
    const ends = plans[jobIndex]
    if (!ends) {
      job.options.onDone?.()
      return null
    }
    const { from, opacity, duration, ease, stagger = 0, delay: wait = 0, origin, onDone } = job.options
    const animations: Animation[] = []
    job.targets.forEach((element, index) => {
      const timing = { delay: (wait + stagger * index) * 1000, fill: 'backwards' as const }
      if (origin) element.style.transformOrigin = origin
      animations.push(element.animate([{ transform: from }, { transform: ends[index].transform }], { ...timing, duration: duration * 1000, easing: ease }))
      if (opacity !== undefined) {
        animations.push(element.animate([{ opacity }, { opacity: ends[index].opacity }], { ...timing, duration: duration * 600, easing: 'ease-out' }))
      }
    })
    // Held on the first frame until the trigger arrives.
    for (const animation of animations) animation.pause()
    const restoreOrigin = () => { if (origin) for (const element of job.targets) element.style.transformOrigin = '' }
    Promise.all(animations.map(animation => animation.finished)).then(() => { restoreOrigin(); onDone?.() }, () => {})
    return { animations, restoreOrigin }
  })

  // 3. Then the triggers, which measure the page once now that nothing else is writing.
  jobs.forEach((job, jobIndex) => {
    const run = started[jobIndex]
    if (!run) return
    const play = () => { for (const animation of run.animations) animation.play() }
    const watch = ScrollTrigger.create({ trigger: job.options.trigger, start: job.options.start, once: true, onEnter: play })
    job.stop = () => {
      watch.kill()
      for (const animation of run.animations) animation.cancel()
      run.restoreOrigin()
    }
  })
}

/**
 * A one-time entrance played by the browser's own animation engine (Web Animations) instead of a JS tween.
 *
 * Why this shape:
 * - Safari on iPhone runs requestAnimationFrame at 60 Hz even on 120 Hz screens; transform and opacity
 *   animations handed to the browser run on the compositor at the screen's full rate.
 * - The start pose is a paused animation held on its first frame, created in the same task that sets the page up
 *   (a microtask later, together with every other entrance), so the browser never has to notice a style change to
 *   start it and nothing paints in between.
 * - When the animation ends it simply stops applying: no inline styles to clean up, no layer to drop afterwards.
 * - Something already on screen at setup (a reload that kept the scroll, a rotated phone) is left as it is,
 *   because hiding what the reader is looking at and playing it again is exactly the flash we are avoiding.
 *
 * ScrollTrigger only decides when to start. Returns a cleanup that drops the animations.
 */
export function cssEnter(targets: Array<HTMLElement | SVGElement>, options: EnterOptions) {
  if (!targets.length || typeof Element.prototype.animate !== 'function') return () => {}
  const job: Job = { targets, options, cancelled: false }
  if (!queue.length) queueMicrotask(flush)
  queue.push(job)
  return () => {
    job.cancelled = true
    job.stop?.()
    job.stop = undefined
  }
}

type HoldOptions = Omit<EnterOptions, 'trigger' | 'start'>

/**
 * The start pose of a browser-run entrance, held on its first frame until `play` is called. A batch
 * (ScrollTrigger.batch) uses it directly, so it can decide the order and the delay when its rows arrive.
 * `play(extra)` adds `extra` seconds to every element's delay, which lets a batch line its arrivals up one after another.
 * Reads every resting pose first and then writes the held animations, like the queue above, so it costs one layout pass.
 */
export function holdEnter(targets: Array<HTMLElement | SVGElement>, options: HoldOptions) {
  const { from, to, opacity, duration, ease, stagger = 0, delay: wait = 0, origin, onDone } = options
  if (!targets.length || typeof Element.prototype.animate !== 'function') return { play: () => {}, cancel: () => {} }

  const ends = targets.map(element => {
    const settled = getComputedStyle(element)
    return { transform: to ?? settled.transform, opacity: settled.opacity }
  })
  const animations: Animation[] = []
  targets.forEach((element, index) => {
    const timing = { delay: (wait + stagger * index) * 1000, fill: 'backwards' as const }
    if (origin) element.style.transformOrigin = origin
    animations.push(element.animate([{ transform: from }, { transform: ends[index].transform }], { ...timing, duration: duration * 1000, easing: ease }))
    if (opacity !== undefined) {
      animations.push(element.animate([{ opacity }, { opacity: ends[index].opacity }], { ...timing, duration: duration * 600, easing: 'ease-out' }))
    }
  })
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
