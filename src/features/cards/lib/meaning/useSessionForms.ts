'use client'

import { useEffect } from 'react'
import { loadMeaningData } from './meaningData'

type Phrase = { english_phrase?: string | null; en?: string | null }

/**
 * Baixa, com a tela já de pé, as outras formas das próximas frases da sessão: a correção sai na hora em cada uma
 * e segue completa se a internet cair no meio.
 */
export function useSessionForms(cards: (Phrase | null | undefined)[], enabled = true) {
  const next = enabled ? cards.slice(0, 12).map((card) => card?.english_phrase || card?.en || '').filter(Boolean).join('\n') : ''
  useEffect(() => {
    if (!next) return
    const timer = setTimeout(() => void loadMeaningData(next.split('\n')), 1200)
    return () => clearTimeout(timer)
  }, [next])
}
