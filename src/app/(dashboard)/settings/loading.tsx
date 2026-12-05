export default function Loading() {
  return (
    <div className="gm gm-settings" data-granola="settings" role="status" aria-busy="true" aria-label="Carregando configurações">
      <header aria-hidden="true">
        <p className="gm-eyebrow">Conta</p>
        <div className="gm-skeleton gm-skeleton--title" />
        <div className="gm-skeleton gm-skeleton--line" />
        <div className="gm-skeleton gm-skeleton--line gm-skeleton--short" />
      </header>
    </div>
  )
}
