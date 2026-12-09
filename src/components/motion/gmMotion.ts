/**
 * Motion for the minimal signed-in pages (`.gm`).
 *
 * Only transform and opacity move, through the Web Animations API, so the compositor runs every
 * frame and server-rendered style attributes are never rewritten. Callers run this inside the
 * `(prefers-reduced-motion: no-preference)` branch of `gsap.matchMedia()`.
 *
 * - Rows, folds and blocks rise in a short cascade as they scroll into view.
 * - Numbers count up from zero the first time they are seen.
 * - Meters and skill bars draw from the left.
 */

const EASE = 'cubic-bezier(.16, 1, .3, 1)'
const RISE = '.gm :is(.gm-row, .gm-word, .gm-session-row, .gm-mypack, .gm-fold, .gm-empty, .gm-figures > div, .gm-stats > div, .gm-blocks > *, .gm-portfolio-levels > li, .gm-error, .gm-sense, .gm-preview > li, .gm-choice, .gm-level-value, .gm-setting, .gm-ob-option, .gm-ob-answer, .gm-ob-pick, .gm-ob-list > li, .gc-grid > *, .gc-mode, .gm-unit-head, .gm-exam, .gm-plan, .gc-assign-step)'
const COUNT = '.gm :is(.gm-stats dd, .gm-figures dd, .gm-level-value, .gm-row-score, .gm-tally strong)'
const DRAW = '.gm :is(.gm-meter > span, .gm-skill-fill, .gm-split > span)'
const NUMBER = /^(\d{1,3}(?:\.\d{3})+|\d+)(\s*)$/

type Cleanup = () => void

function isEntering(element: Element) {
  // Above the fold, a row only joins the cascade while its page section is still rising;
  // otherwise it is already on screen and moving it again would flicker.
  const section = element.closest('.gm > *')
  return Boolean(section?.getAnimations().some((animation) => animation.playState === 'running' || animation.playState === 'paused'))
}

function countUp(element: Element, delay: number, frames: Set<number>, restores: Set<() => void>) {
  const node = [...element.childNodes].find((child) => child.nodeType === Node.TEXT_NODE && child.nodeValue?.trim())
  const match = node?.nodeValue?.match(NUMBER)
  if (!node || !match) return
  const original = node.nodeValue as string
  const target = Number(match[1].replace(/\./g, ''))
  if (!Number.isFinite(target) || target === 0) return
  const format = (value: number) => `${value.toLocaleString('pt-BR')}${match[2]}`
  const duration = Math.min(1100, 520 + target * 6)
  const start = performance.now() + delay
  let written = format(0)
  node.nodeValue = written
  // Leaving the page mid-count must never strand a partial number.
  const restore = () => {
    if (node.nodeValue === written) node.nodeValue = original
    restores.delete(restore)
  }
  restores.add(restore)
  const tick = (now: number) => {
    // React re-rendered this value: hand the node back untouched.
    if (node.nodeValue !== written) return restores.delete(restore)
    const progress = Math.min(1, Math.max(0, (now - start) / duration))
    const eased = 1 - Math.pow(1 - progress, 4)
    written = progress < 1 ? format(Math.round(target * eased)) : original
    node.nodeValue = written
    if (progress < 1) frames.add(requestAnimationFrame(tick))
    else restores.delete(restore)
  }
  frames.add(requestAnimationFrame(tick))
}

export function setupGmMotion(root: HTMLElement): Cleanup {
  const animations = new Set<Animation>()
  const frames = new Set<number>()
  const restores = new Set<() => void>()
  const seen = new WeakSet<Element>()
  let batch: Element[] = []
  let flush = 0

  const play = (element: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
    const animation = element.animate(keyframes, { id: 'gm-motion', fill: 'backwards', ...options })
    animations.add(animation)
    animation.onfinish = () => animations.delete(animation)
    animation.oncancel = () => animations.delete(animation)
  }

  const run = () => {
    flush = 0
    const items = batch.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
    batch = []
    let step = 0
    for (const element of items) {
      const delay = Math.min(step, 9) * 55
      if (element.matches(RISE)) {
        play(element, [{ opacity: 0, transform: 'translate3d(0, 16px, 0)' }, { opacity: 1, transform: 'none' }], {
          duration: 720,
          delay: delay + (isEntering(element) ? 140 : 0),
          easing: EASE,
        })
        step += 1
      }
      if (element.matches(DRAW)) {
        play(element, [{ transform: 'scaleX(0)' }, {}], { duration: 1100, delay: delay + 180, easing: EASE })
      }
      if (element.matches(COUNT)) countUp(element, delay + 160, frames, restores)
    }
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        observer.unobserve(entry.target)
        if (entry.target.contains(document.activeElement)) continue
        batch.push(entry.target)
      }
      if (batch.length && !flush) flush = requestAnimationFrame(run)
    },
    { rootMargin: '0px 0px -6% 0px' },
  )

  const watch = (container: Element) => {
    const found = [container, ...container.querySelectorAll(`${RISE}, ${COUNT}, ${DRAW}`)]
    for (const element of found) {
      if (seen.has(element) || !element.matches(`${RISE}, ${COUNT}, ${DRAW}`)) continue
      if (element.closest('details:not([open]), [hidden], [data-product-motion]')) continue
      seen.add(element)
      const rect = element.getBoundingClientRect()
      const inView = rect.width > 0 && rect.top < innerHeight && rect.bottom > 0
      if (!inView) {
        observer.observe(element)
        continue
      }
      // On screen already: join the page's own entrance now, before the next paint, or stay put.
      if (isEntering(element) && !element.contains(document.activeElement)) batch.push(element)
    }
    if (batch.length) {
      if (flush) cancelAnimationFrame(flush)
      run()
    }
  }

  watch(root)
  const mutations = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes') {
        if (record.target instanceof Element) watch(record.target)
        continue
      }
      record.addedNodes.forEach((node) => {
        if (node instanceof Element) watch(node)
      })
    }
  })
  // Opening a fold or switching a tab reveals content that was never measured.
  mutations.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'hidden'] })

  return () => {
    observer.disconnect()
    mutations.disconnect()
    if (flush) cancelAnimationFrame(flush)
    frames.forEach((frame) => cancelAnimationFrame(frame))
    animations.forEach((animation) => animation.cancel())
    restores.forEach((restore) => restore())
  }
}
