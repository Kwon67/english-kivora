export default function Loading() {
  return (
    <div className="gm gm-today" data-granola="today" role="status" aria-busy="true">
      <header>
        <p className="gm-eyebrow">Prática em contexto</p>
        <h1 className="gm-display gm-display--md">Hoje.</h1>
        <p className="gm-sub">Preparando sua prática…</p>
      </header>
      <div className="gm-session" aria-hidden="true">
        <div className="gm-session-top"><span className="gm-session-count">Etapa <strong>1</strong> de 5</span></div>
        <div className="gm-steps"><span data-reached="true" /><span /><span /><span /><span /></div>
      </div>
    </div>
  )
}
