/**
 * Elastic motion for things that switch: the thumb of an on/off switch squashes and stretches as it crosses,
 * and the raised pill of a segmented control travels from the old option to the new one like a rubber band.
 * Both move only transform (the `scale` property on thumbs, a transform on the travelling pill), and both
 * stand still under prefers-reduced-motion, where the state simply changes.
 */

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Thumbs and knobs of on/off switches. The thumb's own transform keeps carrying it across. */
export const SWITCH_THUMBS = '.gm-switch-thumb, .gc-switch-knob, [data-elastic-thumb]'

/** Segmented controls whose current option is a filled pill: tabs, mode and role switchers, quick picks. */
export const PILL_GROUPS = [
  '.workspace-section-tabs',
  '.gm-tabs:not(.gm-account-nav)',
  '.gm-filter-chips',
  '.gc-assign-quick',
  '.blitz-entry-modes',
  '[data-elastic-pill]',
].join(', ')

const ACTIVE = ':is([aria-selected="true"], [aria-pressed="true"], [aria-current="page"])'

/** Squash and stretch on a switch thumb. Uses the `scale` property so the CSS translate keeps running. */
export function playElastic(thumb: Element | null | undefined) {
  if (!thumb || typeof (thumb as HTMLElement).animate !== 'function' || reduced()) return
  thumb.getAnimations().forEach((animation) => { if (animation.id === 'elastic') animation.cancel() })
  thumb.animate(
    [
      { scale: '1 1' },
      { scale: '1.38 0.8', offset: 0.24 },
      { scale: '0.9 1.1', offset: 0.5 },
      { scale: '1.05 0.96', offset: 0.72 },
      { scale: '1 1' },
    ],
    { id: 'elastic', duration: 560, easing: 'cubic-bezier(.3, .7, .4, 1)' },
  )
}

/** Choice cards (a mode, a weekday) give a soft rubber press when picked. Uses `scale`, like the thumbs. */
export const CHOICE_CARDS = '.gc-assign-mode, .gc-day, [data-elastic-choice]'

export function playPress(card: Element | null | undefined) {
  if (!card || typeof (card as HTMLElement).animate !== 'function' || reduced()) return
  card.getAnimations().forEach((animation) => { if (animation.id === 'elastic-press') animation.cancel() })
  card.animate(
    [
      { scale: '1' },
      { scale: '0.95', offset: 0.22 },
      { scale: '1.03', offset: 0.52 },
      { scale: '0.995', offset: 0.78 },
      { scale: '1' },
    ],
    { id: 'elastic-press', duration: 520, easing: 'cubic-bezier(.3, .7, .4, 1)' },
  )
}

/** Damped spring from 0 to 1. Low damping overshoots: that is the rubber in the band. */
export function spring(t: number, damping: number, stiffness = 22) {
  if (t <= 0) return 0
  const decay = damping * stiffness
  const frequency = stiffness * Math.sqrt(1 - damping * damping)
  return 1 - Math.exp(-decay * t) * (Math.cos(frequency * t) + (decay / frequency) * Math.sin(frequency * t))
}

type Box = { left: number; top: number; width: number; height: number }

/**
 * Keyframes for a pill that is laid out at `to` and starts at `from`. The leading edge runs ahead on a
 * bouncy spring, the trailing edge follows a beat later on a calmer one, so the pill stretches across the
 * gap, overshoots and settles. Height gives a little while it is stretched.
 */
export function pillKeyframes(from: Box, to: Box, duration = 620, frames = 28): Keyframe[] {
  const rightward = to.left >= from.left
  const keyframes: Keyframe[] = []
  for (let frame = 0; frame <= frames; frame++) {
    const t = (frame / frames) * (duration / 1000)
    const lead = frame === frames ? 1 : spring(t, 0.42)
    const trail = frame === frames ? 1 : spring(t - 0.045, 0.62)
    const leftProgress = rightward ? trail : lead
    const rightProgress = rightward ? lead : trail
    const left = from.left + (to.left - from.left) * leftProgress
    const right = from.left + from.width + (to.left + to.width - from.left - from.width) * rightProgress
    const width = Math.max(to.width * 0.5, right - left)
    const resting = from.width + (to.width - from.width) * Math.min(1, Math.max(0, lead))
    const stretch = Math.max(0, width / Math.max(1, resting) - 1)
    const top = from.top + (to.top - from.top) * lead
    const x = left - to.left
    const y = top - to.top
    const scaleX = width / Math.max(1, to.width)
    const scaleY = Math.max(0.84, 1 - stretch * 0.35) * (from.height + (to.height - from.height) * Math.min(1, lead)) / Math.max(1, to.height)
    keyframes.push({ transform: `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})` })
  }
  return keyframes
}

type Flight = { pill: HTMLElement; animation: Animation; held: HTMLElement[] }
const flights = new WeakMap<Element, Flight>()

function boxIn(group: HTMLElement, rect: DOMRect): Box {
  const outer = group.getBoundingClientRect()
  return {
    left: rect.left - outer.left - group.clientLeft + group.scrollLeft,
    top: rect.top - outer.top - group.clientTop + group.scrollTop,
    width: rect.width,
    height: rect.height,
  }
}

function hold(element: HTMLElement) {
  element.setAttribute('data-elastic-hold', '')
}

function release(flight: Flight) {
  flight.held.forEach((element) => element.removeAttribute('data-elastic-hold'))
  // The option's own background fades back in under the pill, then the pill goes.
  window.setTimeout(() => flight.pill.remove(), 280)
}

/** Sends the filled pill from `previous` to `next` inside `group`. */
export function slidePill(group: HTMLElement, previous: HTMLElement, next: HTMLElement) {
  if (reduced() || typeof next.animate !== 'function') return
  const inFlight = flights.get(group)
  const fromRect = inFlight?.pill.isConnected ? inFlight.pill.getBoundingClientRect() : previous.getBoundingClientRect()
  if (inFlight) {
    inFlight.animation.cancel()
    inFlight.held.forEach((element) => element.removeAttribute('data-elastic-hold'))
    inFlight.pill.remove()
    flights.delete(group)
  }

  // Read the settled look of the new option: with its transition off, the computed style is the end state.
  const transition = next.style.transition
  next.style.transition = 'none'
  const look = getComputedStyle(next)
  const background = look.backgroundColor
  const pillStyle = {
    background,
    borderRadius: look.borderRadius,
    boxShadow: look.boxShadow,
    border: `${look.borderTopWidth} ${look.borderTopStyle} ${look.borderTopColor}`,
  }
  next.style.transition = transition
  if (!background || /rgba?\([^)]*,\s*0\)$|transparent/.test(background)) return

  const from = boxIn(group, fromRect)
  const to = boxIn(group, next.getBoundingClientRect())
  if (Math.abs(from.left - to.left) < 1 && Math.abs(from.top - to.top) < 1) return

  if (getComputedStyle(group).position === 'static') group.style.position = 'relative'
  group.style.isolation = 'isolate'

  const pill = document.createElement('span')
  pill.className = 'k-elastic-pill'
  pill.setAttribute('aria-hidden', 'true')
  Object.assign(pill.style, pillStyle, {
    left: `${to.left}px`,
    top: `${to.top}px`,
    width: `${to.width}px`,
    height: `${to.height}px`,
  })
  group.append(pill)

  const held = [previous, next]
  held.forEach(hold)
  const animation = pill.animate(pillKeyframes(from, to), { duration: 620, easing: 'linear', fill: 'backwards' })
  const flight = { pill, animation, held }
  flights.set(group, flight)
  animation.onfinish = () => {
    if (flights.get(group) === flight) flights.delete(group)
    release(flight)
  }
}

function activeChildren(group: Element) {
  return [...group.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.matches(ACTIVE))
}

function wasActive(record: MutationRecord) {
  return record.attributeName === 'aria-current' ? record.oldValue === 'page' : record.oldValue === 'true'
}

/**
 * Watches `root` for switches and segmented controls. Switch thumbs get the squash on every toggle,
 * pills travel whenever the current option of a group changes. Returns a cleanup.
 */
export function setupElastic(root: HTMLElement) {
  const onClick = (event: MouseEvent) => {
    const target = event.target instanceof Element ? event.target : null
    const control = target?.closest<HTMLElement>('[role="switch"]:not(input)')
    if (control && !control.matches(':disabled, [aria-disabled="true"], [aria-busy="true"]')) playElastic(control.querySelector(SWITCH_THUMBS))
  }
  const onChange = (event: Event) => {
    const input = event.target instanceof HTMLInputElement ? event.target : null
    if (!input) return
    if (input.type === 'checkbox') playElastic(input.closest('label, [data-elastic-switch]')?.querySelector(SWITCH_THUMBS))
    // The practice band switch already slides its thumb; the thumb squashes on the way.
    if (input.type === 'radio') playElastic(input.closest('.gc-levels-track')?.querySelector('.gc-levels-thumb'))
    playPress(input.closest(CHOICE_CARDS))
  }

  const observer = new MutationObserver((records) => {
    const changed = new Map<HTMLElement, HTMLElement | undefined>()
    for (const record of records) {
      const option = record.target
      if (!(option instanceof HTMLElement)) continue
      const group = option.parentElement
      if (!group?.matches(PILL_GROUPS)) continue
      if (!changed.has(group)) changed.set(group, undefined)
      if (wasActive(record) && !option.matches(ACTIVE)) changed.set(group, option)
    }
    changed.forEach((previous, group) => {
      const current = activeChildren(group)
      if (current.length !== 1 || !previous || previous === current[0] || !previous.isConnected) return
      slidePill(group, previous, current[0])
    })
  })
  observer.observe(root, {
    subtree: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: ['aria-selected', 'aria-pressed', 'aria-current'],
  })

  root.addEventListener('click', onClick)
  root.addEventListener('change', onChange)
  return () => {
    observer.disconnect()
    root.removeEventListener('click', onClick)
    root.removeEventListener('change', onChange)
  }
}
