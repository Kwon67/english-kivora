/**
 * Opening and closing blocks (level cards, folders, folds) without animating height.
 *
 * The page is laid out once in its final shape and only transform, opacity and clip-path move after that, through
 * the Web Animations API: the block unrolls from its top edge while everything below it slides along. A list of
 * fifty rows therefore costs the same per frame as a list of two. The edge only travels as far as the screen
 * goes, so a very tall list opens at the same calm speed as a short one.
 *
 * A second tap turns the movement around from wherever it is. Under prefers-reduced-motion the state just changes.
 */

const EASE = 'cubic-bezier(.32, .72, 0, 1)'
const ID = 'unfold'

type Run = { hidden: () => number; stop: () => void }
type Shift = { element: HTMLElement; by: number }
type Frame = Shift & { radius: string }

const running = new WeakMap<HTMLElement, Run>()
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const hasFrame = (style: CSSStyleDeclaration) =>
  parseFloat(style.borderBottomWidth) > 0 || !/^(transparent|rgba\(\d+, \d+, \d+, 0\))$/.test(style.backgroundColor)

/** Runs `read` with the content taken out of the flow, which is where the page stands once it is closed. */
function whileCollapsed<T>(parts: HTMLElement[], root: HTMLElement, read: () => T): T {
  const saved = parts.map((part) => ({ part, position: part.style.position, width: part.style.width, minHeight: '' }))
  const minHeight = root.style.minHeight
  const widths = parts.map((part) => part.offsetWidth)
  // Without this the browser would clamp the scroll while the page is momentarily shorter.
  root.style.minHeight = `${root.offsetHeight}px`
  parts.forEach((part, index) => {
    part.style.width = `${widths[index]}px`
    part.style.position = 'absolute'
  })
  const result = read()
  saved.forEach(({ part, position, width }) => { part.style.position = position; part.style.width = width })
  root.style.minHeight = minHeight
  return result
}

/**
 * How much of a block is rolled up when the movement starts and when it ends, in pixels. `travel` is how far the
 * edge can go before leaving the screen; `from` is where a movement that is being turned around had got to.
 */
export function unfoldRange({ open, inner, travel, from }: { open: boolean; inner: number; travel: number; from?: number }) {
  return {
    start: Math.min(inner, from ?? (open ? inner : inner - travel)),
    end: open ? inner - travel : inner,
  }
}

/** What has to move with `box`: what comes after it, at every level up to the page or the scrolling window. */
function surroundings(box: HTMLElement) {
  const page = document.scrollingElement as HTMLElement
  let scroller = page
  let root: HTMLElement = box
  const below: HTMLElement[] = []
  const around: Frame[] = []
  const boxBottom = box.getBoundingClientRect().bottom
  const reach = innerHeight + box.offsetHeight + 80
  for (let node = box; node.parentElement && node !== document.body; node = node.parentElement) {
    root = node
    for (let next = node.nextElementSibling; next; next = next.nextElementSibling) {
      if (!(next instanceof HTMLElement)) continue
      const rect = next.getBoundingClientRect()
      if (rect.top > reach) break
      if (rect.height && rect.top >= boxBottom - 2 && !/fixed|absolute/.test(getComputedStyle(next).position)) below.push(next)
    }
    if (node.matches('.workspace-motion, #main-content')) break
    const parent = node.parentElement
    const style = getComputedStyle(parent)
    if (/auto|scroll/.test(style.overflowY) && parent !== document.body) { scroller = parent; break }
    if (hasFrame(style) && !parent.matches('.workspace-motion, #main-content')) around.push({ element: parent, by: 0, radius: style.borderRadius })
  }
  return { page, scroller, root, below, around }
}

/**
 * Animates `box` between closed and open. The content must already be displayed when this is called; `onClosed`
 * is where the caller hides it. `parts` is what disappears: the box itself, or the body of a card that stays.
 */
export function unfold(box: HTMLElement, open: boolean, { parts = [box], onClosed }: { parts?: HTMLElement[]; onClosed?: () => void } = {}) {
  const previous = running.get(box)
  const from = previous?.hidden()
  previous?.stop()
  const settle = () => { if (!open) onClosed?.() }
  if (typeof box.animate !== 'function' || calm() || !box.offsetHeight) return settle()

  const { page, scroller, root, below, around } = surroundings(box)
  const measure = () => ({
    box: box.getBoundingClientRect(),
    below: below.map((element) => element.getBoundingClientRect().top),
    around: around.map(({ element }) => element.getBoundingClientRect().bottom),
  })
  const opened = measure()
  const closed = whileCollapsed(parts, root, measure)
  const whole = parts[0] === box
  const height = opened.box.height
  const inner = whole ? height : opened.box.bottom - closed.box.bottom
  const screenBottom = scroller === page ? innerHeight : Math.min(innerHeight, scroller.getBoundingClientRect().bottom)
  const edge = opened.box.bottom - inner
  const travel = Math.min(inner, Math.max(0, screenBottom - edge + 24))
  if (inner < 1 || travel < 1) return settle()

  const shifts: Shift[] = below
    .map((element, index) => ({ element, by: opened.below[index] - closed.below[index], top: closed.below[index] }))
    .filter(({ by, top }) => by > 0.5 && top < screenBottom + 40)
  const frames: Frame[] = around
    .map((frame, index) => ({ ...frame, by: opened.around[index] - closed.around[index], bottom: closed.around[index] }))
    .filter(({ by, bottom }) => by > 0.5 && bottom < screenBottom)

  const { start, end } = unfoldRange({ open, inner, travel, from })
  const duration = (open ? 400 : 340) + Math.min(travel, 700) * 0.2
  const timing: KeyframeAnimationOptions = { id: ID, duration, easing: EASE, fill: 'both' }
  const animations: Animation[] = []
  const move = (element: HTMLElement, by: number) => animations.push(element.animate(
    [{ transform: `translate3d(0, ${(by * start) / inner}px, 0)` }, { transform: `translate3d(0, ${(by * end) / inner}px, 0)` }], timing))
  // Without a frame of its own the block leaves room at the sides for focus rings.
  const cut = (hidden: number, radius: string | null) => radius === null ? `inset(-8px -8px ${hidden}px -8px)` : `inset(0 0 ${hidden}px 0 round ${radius})`
  const crop = (element: HTMLElement, by: number, radius: string | null) => animations.push(element.animate(
    [{ clipPath: cut((by * start) / inner, radius) }, { clipPath: cut((by * end) / inner, radius) }], timing))

  const style = getComputedStyle(box)
  const restore: (() => void)[] = []
  if (!whole || hasFrame(style)) crop(box, inner, hasFrame(style) ? style.borderRadius || '0px' : null)
  else {
    // The box goes up by what is hidden and its content comes back down by the same amount: the content stands
    // still and only the bottom edge travels, with nothing to repaint.
    const { overflow, pointerEvents } = box.style
    box.style.overflow = 'hidden'
    box.style.overflow = 'clip'
    box.style.pointerEvents = 'none'
    restore.push(() => { box.style.overflow = overflow; box.style.pointerEvents = pointerEvents })
    move(box, -inner)
    for (const child of box.children) if (child instanceof HTMLElement) move(child, inner)
  }
  shifts.forEach(({ element, by }) => {
    move(element, -by)
    // Tells the page's scroll entrances that this is not someone scrolling: see gmMotion.
    element.dataset.unfolding = ''
    restore.push(() => { delete element.dataset.unfolding })
  })
  frames.forEach(({ element, by, radius }) => crop(element, by, radius || '0px'))
  const shown = 1 - start / inner
  parts.forEach((part) => animations.push(part.animate(
    [{ opacity: open ? (from === undefined ? 0 : Math.max(0.3, shown)) : 1 }, { opacity: open ? 1 : 0 }],
    { ...timing, duration: open ? duration * 0.7 : duration * 0.8, easing: 'ease-out' })))

  // Closing near the end of the page makes it too short to stay scrolled where it is: glide there with it.
  const overshoot = open ? 0 : scroller.scrollTop - Math.max(0, scroller.scrollHeight - inner - scroller.clientHeight)
  if (overshoot > 1 && root !== box) {
    animations.push(root.animate([{ transform: 'translate3d(0, 0, 0)' }, { transform: `translate3d(0, ${overshoot}px, 0)` }], timing))
  }

  const lead = animations[0]
  const run: Run = {
    hidden: () => start + (end - start) * (lead.effect?.getComputedTiming().progress ?? 1),
    stop: () => {
      lead.onfinish = null
      animations.forEach((animation) => animation.cancel())
      restore.forEach((undo) => undo())
      if (running.get(box) === run) running.delete(box)
    },
  }
  running.set(box, run)
  lead.onfinish = () => {
    // Hide first, then let go: both land in the same frame.
    settle()
    run.stop()
  }
}

/**
 * Rows added to or taken from the middle of a list. Call it before the change; call what it returns after, once the
 * page has its new shape: rows that stayed slide to their new place, new ones fade in where they are.
 */
export function carryRows(list: HTMLElement) {
  if (typeof list.animate !== 'function' || calm()) return () => {}
  const places = new Map<Element, number>()
  for (const element of [...list.children, ...surroundings(list).below]) places.set(element, element.getBoundingClientRect().top)
  return () => {
    const rows = [...list.children]
    const moved: { element: Element; before: number; after: number }[] = []
    for (const [element, before] of places) {
      if (!element.isConnected) continue
      const after = element.getBoundingClientRect().top
      if (Math.abs(after - before) > 0.5 && Math.min(before, after) < innerHeight + 40) moved.push({ element, before, after })
    }
    if (!moved.length) return
    const highest = Math.min(...moved.map(({ before, after }) => Math.min(before, after)))
    const travel = Math.max(0, innerHeight - highest + 24)
    const timing: KeyframeAnimationOptions = { id: ID, duration: 400, easing: EASE }
    // The card already has its new size: rows on their way in must not show outside it.
    const { overflow } = list.style
    list.style.overflow = 'clip'
    const settle = list.animate([], timing)
    settle.onfinish = settle.oncancel = () => { list.style.overflow = overflow === 'clip' ? '' : overflow }
    for (const { element, before, after } of moved) {
      const by = after - before
      const from = by > 0 ? -by : Math.min(-by, travel)
      const to = by > 0 ? -(by - Math.min(by, travel)) : 0
      const slide = element.animate([{ transform: `translate3d(0, ${from}px, 0)` }, { transform: `translate3d(0, ${to}px, 0)` }], timing)
      element.setAttribute('data-unfolding', '')
      slide.onfinish = slide.oncancel = () => element.removeAttribute('data-unfolding')
    }
    for (const row of rows) {
      const { top } = row.getBoundingClientRect()
      if (places.has(row) || top > innerHeight) continue
      // From the top down, each one as the rows sliding away clear its place, so the card is never seen empty.
      const delay = Math.max(0, (top - highest) / (travel || 1)) * 140
      row.animate([{ opacity: 0 }, { opacity: 1 }], { id: ID, duration: 240, delay, easing: 'ease-out', fill: 'backwards' })
    }
  }
}

/** Is this box still on its way to being closed or opened? */
export const isUnfolding = (box: HTMLElement) => running.has(box)

/**
 * Every `<details>` of the signed-in pages opens and closes this way. While it closes it stays `open` for the
 * browser and carries `data-closing`, so arrows can already turn back.
 */
export function setupFolds() {
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || !(event.target instanceof Element)) return
    const summary = event.target.closest('summary')
    const details = summary?.parentElement
    if (!summary || !(details instanceof HTMLDetailsElement) || !details.closest('[data-kivora-workspace], .tsp')) return
    const control = event.target.closest('a, button, input, select, textarea, label')
    if (control && summary.contains(control)) return
    event.preventDefault()
    const open = !details.open || details.hasAttribute('data-closing')
    details.toggleAttribute('data-closing', !open)
    if (open) details.open = true
    unfold(details, open, {
      parts: [...details.children].filter((child): child is HTMLElement => child !== summary && child instanceof HTMLElement),
      onClosed: () => { details.open = false; details.removeAttribute('data-closing') },
    })
  }
  document.addEventListener('click', onClick)
  return () => document.removeEventListener('click', onClick)
}
