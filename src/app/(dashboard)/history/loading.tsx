export default function Loading() {
  return (
    <div className="gm gm--wide gm-history" data-granola="history" role="status" aria-busy="true" aria-label="Carregando histórico">
      <header aria-hidden="true">
        <p className="gm-eyebrow">Histórico</p>
        <div className="gm-skeleton gm-skeleton--title" />
        <div className="gm-skeleton gm-skeleton--line" />
        <div className="gm-skeleton gm-skeleton--line gm-skeleton--short" />
      </header>
    </div>
  )
}
