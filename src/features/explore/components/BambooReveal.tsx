'use client'

import { useLayoutEffect, useRef, type ReactNode } from 'react'

/**
 * O bambu fica no fim da página inicial, então ele só cresce quando aparece na tela. Sem JavaScript,
 * ele já aparece pronto. Com JavaScript, o verde espera escondido até o bambu entrar na tela e aí
 * cresce do A1 até o nível do membro. Quando a página se atualiza sozinha (lição concluída), o
 * bambu muda junto, sem recomeçar a animação.
 */
export default function BambooReveal({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const element = root.current
    if (!element || element.dataset.play) return
    if (!('IntersectionObserver' in window)) {
      element.dataset.play = 'true'
      return
    }
    element.dataset.armed = 'true'
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      element.dataset.play = 'true'
      observer.disconnect()
    }, { threshold: 0.25 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return <div ref={root} className="kb-reveal">{children}</div>
}
