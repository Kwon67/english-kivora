/**
 * Where a notice opens. It comes in at the top, under whatever is pinned there, and steps down past any button or field
 * it would land on, so nothing the learner is about to tap gets covered. The bottom of the screen, where the app keeps
 * its dock and its main actions, is never used.
 */

type Box = { top: number; bottom: number; left: number; right: number }

const GAP = 10
/** Taller than this, a control is a whole card: it stays easy to tap with a notice over part of it. */
const CARD_HEIGHT = 160
const CONTROLS = 'button, a[href], input, textarea, select, [role="button"], [role="tab"], [role="switch"]'

export function noticeTop({ from, height, limit, controls }: { from: number; height: number; limit: number; controls: Box[] }) {
  let top = from
  for (let step = 0; step <= controls.length; step += 1) {
    const hit = controls.filter((box) => box.top < top + height + GAP / 2 && box.bottom > top - GAP / 2)
    if (hit.length === 0) return top
    top = Math.max(...hit.map((box) => box.bottom)) + GAP
    if (top > limit) return from
  }
  return from
}

/** The strip the iPhone keeps for its clock and camera, in pixels. */
function safeAreaTop() {
  const probe = document.createElement('i')
  probe.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top, 0px)'
  document.body.append(probe)
  const height = probe.offsetHeight
  probe.remove()
  return height
}

/** The bottom edge of a bar pinned to the top of the screen, or 0 when there is none. */
function pinnedBottom(safeTop: number) {
  for (const element of document.elementsFromPoint(window.innerWidth / 2, safeTop + 44)) {
    for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) {
      const { position } = getComputedStyle(node)
      if (position !== 'fixed' && position !== 'sticky') continue
      const box = node.getBoundingClientRect()
      if (box.top <= safeTop + 40 && box.height < 180 && !node.matches('[data-sonner-toaster], [data-sonner-toaster] *')) return box.bottom
    }
  }
  return 0
}

/** Measures the page as it is now and leaves the answer in `--k-notice-top`, which notice.css reads. */
export function placeNotice(textLength = 40) {
  if (typeof document === 'undefined' || typeof document.elementsFromPoint !== 'function') return
  const root = document.documentElement
  const width = Math.min(window.innerWidth - 24, 416)
  const left = (window.innerWidth - width) / 2
  const right = left + width
  const safeTop = safeAreaTop()
  const from = Math.max(pinnedBottom(safeTop), safeTop) + GAP
  const controls = Array.from(document.querySelectorAll(CONTROLS), (node) => ({ node, box: node.getBoundingClientRect() }))
    .filter(({ node, box }) => box.width > 0 && box.height > 0 && box.height < CARD_HEIGHT && box.left < right && box.right > left
      && !node.closest('[data-sonner-toaster]'))
    .map(({ box }) => box)
  const height = 60 + Math.floor(textLength / 38) * 20
  root.style.setProperty('--k-notice-top', `${Math.round(noticeTop({ from, height, limit: window.innerHeight * 0.36, controls }))}px`)
}
