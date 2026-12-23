import Link from 'next/link'
import { ArrowUpRight, Compass, Languages, PenLine, Target, Zap } from 'lucide-react'
import TopicMark from '@/components/ui/TopicMark'
import OnboardingChecklist from '@/components/onboarding/OnboardingChecklist'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'

type PacksHubCardProps = {
  isEmptyRoutine?: boolean
  isRecentSignup?: boolean
  problemWordsCount?: number
}

/** Tudo o que dá pra praticar além das lições, numa lista só, em vez de três abas pra abrir. */
export default function PacksHubCard({ isEmptyRoutine = false, isRecentSignup = false, problemWordsCount = 0 }: PacksHubCardProps) {
  if (isEmptyRoutine && isRecentSignup) return <OnboardingChecklist variant="panel" showTertiary />

  const links = [
    { href: '/explore', title: 'Explorar coleções', meta: 'Escolha um tema do seu nível e comece na hora', icon: Compass },
    ...(problemWordsCount > 0 ? [{ href: '/problem-words', title: 'Frases difíceis', meta: `${problemWordsCount} ${problemWordsCount === 1 ? 'frase que escapa' : 'frases que mais escapam'}, num lugar só`, icon: Target }] : []),
    { href: '/practice-path', title: 'Prática por competências', meta: 'Leia, responda e leve seu inglês para novas situações', icon: Languages },
    { href: '/blitz', title: 'Jogar Blitz', meta: 'Um desafio rápido', icon: Zap },
    { href: '/library#user-packs-title', title: 'Criar coleção', meta: 'Suas próprias frases, do seu jeito', icon: PenLine },
  ]

  return (
    <section aria-labelledby="packs-hub-title">
      <div className="gm-section-head"><h2 id="packs-hub-title">Mais pra praticar</h2></div>
      <nav className="gm-rows" aria-label="Mais pra praticar">
        {links.map(link => <Link key={link.href} href={link.href} transitionTypes={navForwardTransitionTypes} prefetch={false} className="gm-row">
          <TopicMark icon={link.icon} />
          <span><span className="gm-row-title">{link.title}</span><span className="gm-row-meta">{link.meta}</span></span>
          <ArrowUpRight size={18} className="gm-row-arrow" aria-hidden="true" />
        </Link>)}
      </nav>
    </section>
  )
}
