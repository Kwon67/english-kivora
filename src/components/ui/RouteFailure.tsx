'use client'
import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { RotateCcw } from 'lucide-react'
import GmStatus from '@/components/ui/GmStatus'

export default function RouteFailure({ reset, admin = false, retryPending = false }: {
  reset: () => void
  admin?: boolean
  retryPending?: boolean
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  return (
    <GmStatus
      eyebrow="Algo saiu do esperado"
      title={<>Não foi possível abrir <em>esta área.</em></>}
      sub={`Tente novamente ou volte para ${admin ? 'a visão geral da administração' : 'o início'}.`}
      headingRef={heading}
      headingId="route-failure-title"
    >
      <button type="button" onClick={reset} aria-disabled={retryPending || undefined} className="g-pill">
        Tentar novamente
        <RotateCcw size={16} aria-hidden="true" />
      </button>
      <Link href={admin ? '/admin/dashboard' : '/home'} className="gm-link">
        {admin ? 'Visão geral' : 'Voltar ao início'}
      </Link>
      {retryPending ? <p role="status" className="gm-note gm-status-pending">Carregando histórico…</p> : null}
    </GmStatus>
  )
}
