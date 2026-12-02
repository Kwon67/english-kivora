'use client'

import './globals.css'
import styles from '@/components/public/PublicFrame.module.css'
import { publicFonts } from '@/components/public/publicFonts'
import { useEffect } from 'react'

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
    <body className={`${styles.frame} ${publicFonts}`}>
      <script async src="/pwa-init.js" />
      <main className={styles.main}>
        <section className={styles.feedback}>
          <p>Erro inesperado</p>
          <h1>Não foi possível continuar</h1>
          <p>A aplicação encontrou uma falha temporária. Nenhum detalhe técnico foi exposto.</p>
          <button type="button" className={styles.action} onClick={retry}>Tentar novamente</button>
        </section>
      </main>
    </body>
  </html>
}
