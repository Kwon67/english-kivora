import styles from '@/components/public/PublicFrame.module.css'
import PublicFrame from '@/components/public/PublicFrame'
import { CloudOff } from 'lucide-react'
import RetryOfflineButton from '@/features/pwa/components/RetryOfflineButton'

export const dynamic = 'force-static'

export default function OfflinePage() {
  return <PublicFrame backHref="/home">
    <section className={styles.feedback} aria-labelledby="feedback-title">
      <CloudOff size={32} strokeWidth={1.6} aria-hidden="true" />
      <h1 id="feedback-title">Você está offline</h1>
      <p>Quando a conexão voltar, tente carregar a página novamente. Você também pode voltar ao início.</p>
      <RetryOfflineButton />
    </section>
  </PublicFrame>
}
