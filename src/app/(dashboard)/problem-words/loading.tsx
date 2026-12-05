export default function Loading() {
  return (
    <div className="gm gm-problems" data-granola="problems" role="status" aria-busy="true" aria-label="Carregando dificuldades">
      <header aria-hidden="true">
        <p className="gm-eyebrow">Dificuldades</p>
        <div className="gm-skeleton gm-skeleton--title" />
        <div className="gm-skeleton gm-skeleton--line" />
        <div className="gm-skeleton gm-skeleton--line gm-skeleton--short" />
      </header>
    </div>
  )
}
