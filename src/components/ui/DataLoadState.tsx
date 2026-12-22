import Display from '@/components/ui/Display'
import { RotateCcw } from 'lucide-react'

export default function DataLoadState({ title, loading, onRetry }: { title: string; loading: boolean; onRetry: () => void }) {
  return <section className="gm gm-status gm-data-state" data-granola="status" aria-busy={loading}>
    <header>
      <p className="gm-eyebrow">{title}</p>
      {loading ? <>
        <Display className="gm-display--md">Carregando <em>dados.</em></Display>
        <p role="status" className="gm-sub gm-data-state-pulse">Só um instante.</p>
      </> : <div role="alert">
        <Display className="gm-display--md">Não foi possível <em>carregar.</em></Display>
        <p className="gm-sub">Não foi possível carregar os dados desta área. Confira a conexão e tente novamente.</p>
        <div className="gm-actions">
          <button type="button" className="g-pill" onClick={onRetry}>Tentar carregar novamente<RotateCcw size={16} aria-hidden="true" /></button>
        </div>
      </div>}
    </header>
  </section>
}
