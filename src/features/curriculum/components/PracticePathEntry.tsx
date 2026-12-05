import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

/** Shared by the learner workspace and its local preview. */
export default function PracticePathEntry() {
  return <nav className="gm-rows" aria-label="Prática por competências">
    <Link href="/practice-path" className="gm-row gm-row--plain">
      <span><span className="gm-row-title">Prática por competências</span><span className="gm-row-meta">Leia, responda e leve seu inglês para novas situações.</span></span>
      <span className="gm-row-end"><span className="sr-only">Explorar práticas</span><ArrowUpRight size={18} className="gm-row-arrow" aria-hidden="true" /></span>
    </Link>
  </nav>
}
