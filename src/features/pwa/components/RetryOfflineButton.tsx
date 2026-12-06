import { RotateCcw } from 'lucide-react'

export default function RetryOfflineButton() {
  return (
    <form action="/offline" method="get">
      <button type="submit" className="g-pill">
        Tentar novamente
        <RotateCcw size={16} aria-hidden="true" />
      </button>
    </form>
  )
}
