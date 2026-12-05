export default function Loading() {
  return (
    <div className="gm gm-generator" data-granola="generate" role="status" aria-busy="true" aria-label="Carregando o gerador">
      <header aria-hidden="true">
        <p className="gm-eyebrow">Gerador IA</p>
        <div className="gm-skeleton gm-skeleton--title" />
        <div className="gm-skeleton gm-skeleton--line" />
        <div className="gm-skeleton gm-skeleton--line gm-skeleton--short" />
      </header>
    </div>
  )
}
