'use client'

import { useEffect } from 'react'
import { RotateCcw } from 'lucide-react'
import GranolaFrame from '@/components/public/granola/GranolaFrame'
import GmStatus from '@/components/ui/GmStatus'

export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  useEffect(() => {
    console.error('Application route error:', error)
  }, [error])

  return (
    <GranolaFrame>
      <GmStatus
        eyebrow="Erro inesperado"
        title={<>Algo saiu do <em>esperado.</em></>}
        sub="Não foi possível carregar esta área agora. Tente novamente em alguns instantes."
      >
        <button type="button" className="g-pill" onClick={retry}>
          Tentar novamente
          <RotateCcw size={16} aria-hidden="true" />
        </button>
        <a href="/home" className="gm-link">Voltar ao início</a>
      </GmStatus>
    </GranolaFrame>
  )
}
