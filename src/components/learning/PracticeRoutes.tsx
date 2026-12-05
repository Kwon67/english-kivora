import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

const routes = [
  { href: '/courses', title: 'Siga sua trilha', detail: 'Lições no seu nível' },
  { href: '/review?mode=guided', title: 'Mude a prática', detail: 'Escute, escreva e relembre' },
  { href: '/tutor', title: 'Puxe uma conversa', detail: 'Situações reais com IA · Pro' },
] as const

export default function PracticeRoutes({ collapsible = false }: { collapsible?: boolean }) {
  const rows = <nav className="gm-rows" aria-label="Outras formas de praticar">
    {routes.map(({ href, title, detail }, index) => (
      <Link key={href} href={href} prefetch={false} className="gm-row">
        <span className="gm-row-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
        <span><span className="gm-row-title">{title}</span><span className="gm-row-meta">{detail}</span></span>
        <ArrowUpRight size={18} className="gm-row-arrow" aria-hidden="true" />
      </Link>
    ))}
  </nav>

  if (collapsible) return <details className="gm-fold"><summary>Outras formas de praticar</summary>{rows}</details>

  return <section aria-labelledby="practice-routes-title">
    <div className="gm-section-head"><h2 id="practice-routes-title">Outros caminhos</h2></div>
    {rows}
  </section>
}
