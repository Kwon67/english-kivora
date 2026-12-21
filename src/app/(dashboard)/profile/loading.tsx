export default function Loading() {
  return (
    <div className="gm gm-settings" data-granola="profile" role="status" aria-busy="true" aria-label="Carregando seu perfil">
      <header aria-hidden="true">
        <p className="gm-eyebrow">Conta</p>
        <div className="gm-skeleton gm-skeleton--title" />
        <div className="gm-skeleton gm-skeleton--line" />
        <div className="gm-skeleton gm-skeleton--line gm-skeleton--short" />
      </header>
    </div>
  )
}
