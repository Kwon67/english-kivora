'use client'

import { useEffect } from 'react'

/** Gives the public pages the landing's scroll behaviour while they are open. */
export default function LandingScrollClass() {
  useEffect(() => {
    const html = document.documentElement
    html.classList.add('kivora-landing-scroll')
    return () => html.classList.remove('kivora-landing-scroll')
  }, [])
  return null
}
