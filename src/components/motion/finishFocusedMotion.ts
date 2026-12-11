import gsap from 'gsap'
import type { FocusEvent } from 'react'

/** Keyboard or autofocus settles an entrance before a learner starts typing. */
export function finishFocusedMotion(event: FocusEvent<HTMLElement>) {
  if (!isKeyboardFocus(event.target)) return
  let element: HTMLElement | null = event.target
  while (element) {
    gsap.getTweensOf(element).forEach(tween => {
      if (tween.repeat() === 0) tween.progress(1)
    })
    if (element === event.currentTarget) break
    element = element.parentElement
  }
}

/**
 * A mouse press focuses a button between pointerdown and pointerup. Jumping a rising entrance to its
 * end there moves the button out from under the pointer and the click never fires, so only keyboard
 * focus (and text fields, which match :focus-visible on click) settles the motion.
 */
export function isKeyboardFocus(target: EventTarget | null) {
  if (!(target instanceof Element)) return false
  try {
    return target.matches(':focus-visible')
  } catch {
    return true
  }
}
