import styles from '@/components/public/PublicFrame.module.css'
import PublicFrame from '@/components/public/PublicFrame'
import { SearchX } from 'lucide-react'

export default function NotFound() {
  return <PublicFrame backHref="/home">
    <section className={styles.feedback} aria-labelledby="feedback-title">
      <SearchX size={32} strokeWidth={1.6} aria-hidden="true" />
      <h1 id="feedback-title">Página não encontrada</h1>
      <p>O endereço acessado não existe ou foi movido.</p>
    </section>
  </PublicFrame>
}
