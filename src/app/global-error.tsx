'use client'

import './globals.css'
import { publicFonts } from '@/components/public/publicFonts'
import { useEffect } from 'react'
import GmStatus from '@/components/ui/GmStatus'

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  useEffect(() => {
    console.error('Global application error:', error)
  }, [error])

  return <html lang="pt-BR" suppressHydrationWarning>
    <body className={`premium-theme antialiased ${publicFonts}`}>
      <script async src="/pwa-init.js" />
      <main id="main-content">
        <GmStatus
          eyebrow="Erro inesperado"
          title={<>Não foi possível <em>continuar.</em></>}
          sub="A aplicação encontrou uma falha temporária. Nenhum detalhe técnico foi exposto."
        >
          <button type="button" className="g-pill" onClick={retry}>Tentar novamente</button>
        </GmStatus>
      </main>
    </body>
  </html>
}
