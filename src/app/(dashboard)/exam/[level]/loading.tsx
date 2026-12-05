export default function Loading() {
  return (
    <div className="gm gm-exam-page" data-granola="exam" role="status" aria-busy="true" aria-label="Carregando prova">
      <header aria-hidden="true">
        <p className="gm-eyebrow">Prova final</p>
        <div className="gm-skeleton gm-skeleton--title" />
        <div className="gm-skeleton gm-skeleton--line" />
        <div className="gm-skeleton gm-skeleton--line gm-skeleton--short" />
      </header>
    </div>
  )
}
