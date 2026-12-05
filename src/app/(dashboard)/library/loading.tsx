export default function Loading() {
  return (
    <div className="gm gm-collection" data-granola="collection" role="status" aria-busy="true" aria-label="Carregando sua coleção">
      <header aria-hidden="true">
        <p className="gm-eyebrow">Coleção</p>
        <div className="gm-skeleton gm-skeleton--title" />
        <div className="gm-skeleton gm-skeleton--line" />
        <div className="gm-skeleton gm-skeleton--line gm-skeleton--short" />
      </header>
    </div>
  )
}
