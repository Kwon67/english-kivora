'use client'

import { useEffect } from 'react'

/**
 * Marks the page with `data-keyboard-open` while the phone's keyboard is up, so the dock steps aside, and keeps the field
 * being typed in on screen. Shared by the student's and the admin's layouts.
 */
export function useKeyboardOpen() {
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return

    let frame = 0
    const updateKeyboard = () => {
      const active = document.activeElement
      const editing = active instanceof HTMLElement &&
        (active.matches('input:not([type="checkbox"]):not([type="radio"]), textarea, select') || active.isContentEditable)
      const keyboardOpen = editing && window.innerHeight - viewport.height > 120
      document.documentElement.toggleAttribute('data-keyboard-open', keyboardOpen)

      if (keyboardOpen && active instanceof HTMLElement) {
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(() => {
          const bounds = active.getBoundingClientRect()
          const visibleBottom = viewport.offsetTop + viewport.height
          if (bounds.bottom > visibleBottom - 16 || bounds.top < viewport.offsetTop + 16) {
            active.scrollIntoView({ block: 'center', behavior: 'instant' })
          }
        })
      }
    }

    viewport.addEventListener('resize', updateKeyboard)
    viewport.addEventListener('scroll', updateKeyboard)
    document.addEventListener('focusin', updateKeyboard)
    document.addEventListener('focusout', updateKeyboard)
    return () => {
      cancelAnimationFrame(frame)
      viewport.removeEventListener('resize', updateKeyboard)
      viewport.removeEventListener('scroll', updateKeyboard)
      document.removeEventListener('focusin', updateKeyboard)
      document.removeEventListener('focusout', updateKeyboard)
      document.documentElement.removeAttribute('data-keyboard-open')
    }
  }, [])
}
