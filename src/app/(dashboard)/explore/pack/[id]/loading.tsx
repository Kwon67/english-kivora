export default function Loading() {
  return (
    <div className="gm gm-pack" data-granola="explore" role="status" aria-busy="true" aria-label="Carregando detalhes da coleção">
      <header aria-hidden="true">
        <p className="gm-eyebrow">Explorar</p>
        <div className="gm-skeleton gm-skeleton--title" />
        <div className="gm-skeleton gm-skeleton--line" />
        <div className="gm-skeleton gm-skeleton--line gm-skeleton--short" />
      </header>
    </div>
  )
}
