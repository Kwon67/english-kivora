/**
 * Continuity between onboarding screens. The old screen lifts away in a blink and the learner's character
 * travels to its place on the next one (OnboardingShell reads the rect left here). WAAPI on transform and
 * opacity only; under reduced motion the screen simply changes.
 */
const EXIT_MS = 150

let guideRect: DOMRect | null = null
let leaving = false

const guide = (root: ParentNode) => root.querySelector<HTMLElement>('[data-ob-guide]')

/** Where the character stood on the previous screen, once. Null when it was not visible. */
export function takeGuideRect() {
  const rect = guideRect
  guideRect = null
  return rect
}

export function leaveStep(change: () => void) {
  const section = document.querySelector<HTMLElement>('.gm-ob-section')
  if (!section || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    change()
    return
  }
  // A second tap while the screen is leaving would skip a step.
  if (leaving) return
  leaving = true

  const parts = section.querySelectorAll('.gm-ob-head > :not(.kv-guide), .kv-guide-says, .gm-ob-hero, .gm-ob-body')
  const animations = [...parts].map((part) => part.animate(
    [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate3d(0, -10px, 0)' }],
    { duration: EXIT_MS, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' },
  ))
  // A timer, not `finished`: a hidden tab pauses animations and must not trap the learner on this screen.
  window.setTimeout(() => {
    leaving = false
    const rect = guide(section)?.getBoundingClientRect()
    guideRect = rect && rect.bottom > 0 && rect.top < window.innerHeight ? rect : null
    change()
    // Same element, new screen (the shell can be reused): never leave it faded out.
    window.setTimeout(() => animations.forEach((animation) => animation.cancel()), 0)
  }, EXIT_MS)
}
