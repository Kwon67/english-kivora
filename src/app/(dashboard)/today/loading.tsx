export default function Loading() {
  return (
    <section className="study-desk study-desk--today" data-granola="today" role="status" aria-busy="true">
      <header className="g-head">
        <p className="g-sticker">Prática em contexto</p>
        <h1 className="g-title">Hoje.</h1>
        <p className="g-lead">Preparando sua prática…</p>
      </header>
      <div className="g-stage" data-tone="sky" aria-hidden="true"><div className="today-loading-sheet"><div className="g-window-bar"><i /><i /><i /><span>Prática em contexto</span><span>1 / 5</span></div></div></div>
    </section>
  )
}
