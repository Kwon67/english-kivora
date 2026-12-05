import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import OnboardingChecklist from '@/components/onboarding/OnboardingChecklist'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'

type PacksHubCardProps = {
  isEmptyRoutine?: boolean
  isRecentSignup?: boolean
}

const links = [
  { href: '/explore', title: 'Explorar pacotes', meta: 'O que já está liberado no seu nível' },
  { href: '/library#user-packs-title', title: 'Criar pacote', meta: 'Seus próprios cards, do seu jeito' },
]

export default function PacksHubCard({ isEmptyRoutine = false, isRecentSignup = false }: PacksHubCardProps) {
  if (isEmptyRoutine && isRecentSignup) return <OnboardingChecklist variant="panel" showTertiary />

  return (
    <section aria-labelledby="packs-hub-title">
      <div className="gm-section-head"><h2 id="packs-hub-title">Seus pacotes</h2></div>
      <nav className="gm-rows" aria-label="Seus pacotes">
        {links.map((link, index) => <Link key={link.href} href={link.href} transitionTypes={navForwardTransitionTypes} prefetch={false} className="gm-row">
          <span className="gm-row-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
          <span><span className="gm-row-title">{link.title}</span><span className="gm-row-meta">{link.meta}</span></span>
          <ArrowUpRight size={18} className="gm-row-arrow" aria-hidden="true" />
        </Link>)}
      </nav>
    </section>
  )
}
