'use client'

import '@/components/onboarding/first-steps.css'
import { useEffect, useState, type CSSProperties } from 'react'
import { Compass, Home, Route, UserRound, X } from 'lucide-react'
import { trackUxEvent } from '@/lib/uxAnalytics'

const STORAGE_KEY = 'kivora_wayfinding_glossary_v1'

const hints = [
  { Icon: Home, title: 'Início', description: 'O que fazer agora e como foi a sua semana.' },
  { Icon: Route, title: 'Trilha', description: 'Suas lições em ordem, e onde você parou.' },
  { Icon: Compass, title: 'Explorar', description: 'Coleções por tema, dentro da Trilha, para quando quiser variar.' },
  { Icon: UserRound, title: 'Seu personagem, no topo', description: 'Dicionário, coleção, progresso e ajustes, em qualquer tela.' },
] as const

export default function NavWayfindingHint() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    try {
      const dismissed = window.localStorage.getItem(STORAGE_KEY)
      if (dismissed === '1') return
      setVisible(true)
      trackUxEvent('wayfinding_glossary_shown')
    } catch {
      setVisible(false)
    }
  }, [])

  function dismiss() {
    try {
      window.localStorage.setItem(STORAGE_KEY, '1')
    } catch {
      // ignore quota errors
    }
    trackUxEvent('wayfinding_glossary_dismissed')
    setVisible(false)
  }

  if (!visible) return null

  return (
    <section role="note" aria-label="Guia de navegação" className="k-start k-start--sheet k-start--map">
      <button type="button" onClick={dismiss} className="k-start-close" aria-label="Entendi, fechar o guia"><X size={20} strokeWidth={1.6} aria-hidden="true" /></button>
      <h2>Onde fica <em>cada coisa.</em></h2>
      <ul className="k-start-steps">
        {hints.map(({ Icon, title, description }, index) => (
          <li key={title} style={{ '--i': index } as CSSProperties}>
            <Icon aria-hidden="true" />
            <div><strong>{title}</strong><span>{description}</span></div>
          </li>
        ))}
      </ul>
    </section>
  )
}
