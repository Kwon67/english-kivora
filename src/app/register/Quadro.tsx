'use client'
/* TELA DE TESTE: ?quadro=1200 congela a entrada da página nesse milissegundo, pra montar vídeo quadro a quadro. */
import { useLayoutEffect } from 'react'
import { gsap } from '@/lib/gsap'
export default function Quadro() {
  useLayoutEffect(() => {
    const q = new URLSearchParams(location.search).get('quadro'); if (q === null) return
    const ms = Number(q)
    const start = gsap.globalTimeline.time()
    gsap.ticker.lagSmoothing(0)
    const css = () => document.getAnimations().forEach(a => { const t = a.effect?.getTiming(); if (!t) return; a.pause(); a.currentTime = ms })
    setTimeout(() => {
      css(); const g = gsap.globalTimeline; const from = g.time(); g.pause()
      for (let t = 0; t <= ms; t += 16) g.time(from + t / 1000)
      g.time(from + ms / 1000); css(); setTimeout(css, 60); void start
      document.documentElement.dataset.quadro = 'ok'
    }, 0)
  }, [])
  return null
}
