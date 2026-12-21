export default function Loading() {
  return (
    <div className="gm gm-onboarding" data-granola="onboarding" data-layout="split" role="status" aria-busy="true" aria-label="Carregando configuração inicial">
      <div className="gm-ob-progress" aria-hidden="true">
        <div className="gm-skeleton" style={{ width: 140, marginTop: 0 }} />
      </div>
      <section className="gm-ob-section" aria-hidden="true">
        <div className="gm-ob-hero"><div className="kv-stage" /></div>
        <header className="gm-ob-head">
          <div className="gm-skeleton gm-skeleton--title" />
          <div className="gm-skeleton gm-skeleton--line" />
          <div className="gm-skeleton gm-skeleton--line gm-skeleton--short" />
        </header>
      </section>
    </div>
  )
}
