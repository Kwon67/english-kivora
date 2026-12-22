'use client'

import './blitz-scenes.css'
import { useEffect, useRef, useState } from 'react'
import { Zap } from 'lucide-react'
import { BLITZ_BASE_POINTS, getComboMultiplier } from '@/features/blitz/lib/blitzScoring'

const TOP = 10
const STEP_MS = 130

/**
 * How the combo pays, shown instead of explained: a run of right answers climbs once by itself when it comes into view,
 * and after that each tap is one more right answer. Points and multipliers come from the real scoring rules.
 */
export default function ComboLadder() {
  const root = useRef<HTMLButtonElement>(null)
  const [hits, setHits] = useState(0)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const stop = () => { timers.current.forEach(clearTimeout); timers.current = [] }

  useEffect(() => {
    const element = root.current
    if (!element) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      watcher.disconnect()
      if (still) { setHits(TOP); return }
      timers.current = Array.from({ length: TOP }, (_, index) => setTimeout(() => setHits(index + 1), 650 + index * STEP_MS))
    }, { threshold: 0.6 })
    watcher.observe(element)
    return () => { watcher.disconnect(); stop() }
  }, [])

  const multiplier = getComboMultiplier(hits)
  return (
    <button ref={root} type="button" className="k-combo" onClick={() => { stop(); setHits((value) => (value >= TOP ? 1 : value + 1)) }} aria-label={`Combo de ${hits} acertos: cada acerto vale ${BLITZ_BASE_POINTS * multiplier} pontos. Toque para somar um acerto.`}>
      <span className="k-combo-head">
        <span><strong>{hits}</strong> {hits === 1 ? 'acerto seguido' : 'acertos seguidos'}</span>
        <span key={multiplier} className="k-combo-times" data-level={multiplier}><Zap size={16} strokeWidth={2} aria-hidden="true" />x{multiplier}</span>
      </span>
      <span className="k-combo-pips" aria-hidden="true">
        {Array.from({ length: TOP }, (_, index) => <i key={index} data-on={index < hits || undefined} data-step={getComboMultiplier(index + 1) !== getComboMultiplier(index) || undefined} />)}
      </span>
      <span className="k-combo-note">Agora cada acerto vale <b>{BLITZ_BASE_POINTS * multiplier} pontos</b></span>
    </button>
  )
}
