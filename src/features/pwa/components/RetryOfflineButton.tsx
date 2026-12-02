import styles from '@/components/public/PublicFrame.module.css'
import { RotateCcw } from 'lucide-react'

export default function RetryOfflineButton() {
  return (
    <form action="/offline" method="get">
      <button type="submit" className={styles.action}>
        <RotateCcw className="h-4 w-4" strokeWidth={2} />
        Tentar novamente
      </button>
    </form>
  )
}
