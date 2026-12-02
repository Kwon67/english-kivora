'use client'

import styles from '@/components/public/PublicFrame.module.css'
import PublicFrame from '@/components/public/PublicFrame'
import { useEffect } from 'react'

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

  return <PublicFrame>
    <section className={styles.feedback}>
        <p>Erro inesperado</p>
        <h1>Algo saiu do esperado</h1>
        <p>Não foi possível carregar esta área agora. Tente novamente em alguns instantes.</p>
        <button type="button" className={styles.action} onClick={retry}>Tentar novamente</button>
      </section>
  </PublicFrame>
}
