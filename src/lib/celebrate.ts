/**
 * Secondary animation for confetti bursts. The confetti is the main action; this is the follow-through:
 * two soft rings spread from where the burst starts, and the thing that earned it gives a small elastic
 * bounce. Only transform and opacity move, the rings are solid lines (no gradients), and nothing runs
 * under prefers-reduced-motion, where the confetti is already off.
 */

type Origin = { x?: number; y?: number }

const reduced = () => typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches

function ring(x: number, y: number, size: number, delay: number, color: string) {
  const element = document.createElement('span')
  element.className = 'k-burst-ring'
  element.setAttribute('aria-hidden', 'true')
  Object.assign(element.style, {
    left: `${x - size / 2}px`,
    top: `${y - size / 2}px`,
    width: `${size}px`,
    height: `${size}px`,
    borderColor: color,
  })
  document.body.append(element)
  const animation = element.animate(
    [
      { opacity: 0, transform: 'scale(.35)' },
      { opacity: 0.55, transform: 'scale(.6)', offset: 0.18 },
      { opacity: 0, transform: 'scale(1.6)' },
    ],
    { duration: 760, delay, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' },
  )
  const remove = () => element.remove()
  animation.onfinish = remove
  animation.oncancel = remove
}

/** The element that earned the burst bounces once, on the `scale` property so its own transform is untouched. */
export function bounce(target: Element | null | undefined, delay = 40) {
  if (!target || typeof (target as HTMLElement).animate !== 'function' || reduced()) return
  target.getAnimations().forEach((animation) => { if (animation.id === 'burst-bounce') animation.cancel() })
  target.animate(
    [
      { scale: '1' },
      { scale: '1.045', offset: 0.3 },
      { scale: '0.985', offset: 0.62 },
      { scale: '1.008', offset: 0.82 },
      { scale: '1' },
    ],
    { id: 'burst-bounce', duration: 620, delay, easing: 'ease-out' },
  )
}

/**
 * Plays the follow-through for a burst at `origin` (fractions of the viewport, as canvas-confetti takes them).
 * With a `target`, the rings start from its centre instead, and it bounces.
 */
export function burstFollowThrough({ origin = {}, target }: { origin?: Origin; target?: Element | null } = {}) {
  if (typeof document === 'undefined' || reduced()) return
  let x = (origin.x ?? 0.5) * window.innerWidth
  let y = (origin.y ?? 0.5) * window.innerHeight
  if (target) {
    const rect = target.getBoundingClientRect()
    if (rect.width && rect.bottom > 0 && rect.top < window.innerHeight) {
      x = rect.left + rect.width / 2
      y = rect.top + rect.height / 2
    }
    bounce(target)
  }
  const size = Math.min(window.innerWidth, window.innerHeight) * 0.42
  ring(x, y, size, 60, 'var(--k-burst-ink, #40552f)')
  ring(x, y, size * 0.62, 180, 'var(--k-burst-accent, #8ed462)')
}
