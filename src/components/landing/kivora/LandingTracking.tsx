'use client'

import { useEffect } from 'react'
import { landingTrack } from './landingTrack'

/** Which part of the page a link sits in: an explicit data-cta, else its section, menu, header or footer. */
function placeOf(link: HTMLElement) {
  const named = link.closest<HTMLElement>('[data-cta]')?.dataset.cta
  if (named) return named
  if (link.closest('dialog')) return 'menu'
  const section = link.closest<HTMLElement>('section[id]')
  if (section) return section.id
  if (link.closest('header')) return 'nav'
  if (link.closest('footer')) return 'footer'
  return 'page'
}

/**
 * Counts signup and login clicks with the place they came from. One listener on the document,
 * so the server-rendered page needs no client code per button.
 */
export default function LandingTracking() {
  useEffect(() => {
    function onClick(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]')
      if (!link) return
      const path = new URL(link.href, location.href).pathname
      if (path === '/register') {
        const level = link.dataset.level
        landingTrack('cta_click', level ? { section: placeOf(link), level } : { section: placeOf(link) })
      } else if (path === '/login') {
        landingTrack('login_click', { section: placeOf(link) })
      }
    }
    document.addEventListener('click', onClick, { capture: true })
    return () => document.removeEventListener('click', onClick, { capture: true })
  }, [])
  return null
}
