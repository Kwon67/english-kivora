import Display from '@/components/ui/Display'
import StepTrack from '@/features/study/components/StepTrack'

export default function Loading() {
  return (
    <div className="gm gm-today" data-granola="today" role="status" aria-busy="true">
      <header>
        <p className="gm-eyebrow">Prática em contexto</p>
        <Display className="gm-display--md">Hoje.</Display>
        <p className="gm-sub">Preparando sua prática…</p>
      </header>
      <div className="gm-session" aria-hidden="true">
        <div className="gm-session-top"><span className="gm-session-count">Etapa <strong>1</strong> de 5</span></div>
        <StepTrack steps={['Preparar', 'Compreender', 'Usar', 'Revisar', 'Concluir']} step={0} />
      </div>
    </div>
  )
}
