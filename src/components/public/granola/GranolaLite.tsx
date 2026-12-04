'use client'

import { useEffect } from 'react'
import { useLandingLite } from '@/components/landing/useLandingLite'

/** Marks slow devices the way the landing does, so the same CSS loops stand down there too. */
export default function GranolaLite() {
  const lite = useLandingLite()
  useEffect(() => {
    const html = document.documentElement
    html.classList.add('kivora-landing-scroll')
    html.classList.toggle('kivora-landing-lite', lite)
    return () => html.classList.remove('kivora-landing-scroll', 'kivora-landing-lite')
  }, [lite])
  return null
}
