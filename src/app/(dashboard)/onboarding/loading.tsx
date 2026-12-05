export default function Loading() {
  return (
    <div className="gm gm-onboarding" data-granola="onboarding" role="status" aria-busy="true" aria-label="Carregando configuração inicial">
      <header aria-hidden="true">
        <p className="gm-eyebrow">Primeiros passos</p>
        <div className="gm-skeleton gm-skeleton--title" />
        <div className="gm-skeleton gm-skeleton--line" />
        <div className="gm-skeleton gm-skeleton--line gm-skeleton--short" />
      </header>
    </div>
  )
}
