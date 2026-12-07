import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import { TUTOR_SCENARIOS } from '@/features/tutor/lib/scenarios'
import { createClient } from '@/lib/supabase/server'
import { getProAccess } from '@/features/billing/lib/proGate'
import { PRO_PLAN } from '@/features/billing/lib/proPlan'

const groups = [
  { id: 'daily', label: 'Dia a dia' },
  { id: 'work', label: 'Trabalho' },
] as const

export default async function TutorPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const isPro = user ? (await getProAccess(user.id)).pro : false
  return (
    <div className="gm gm-tutor" data-granola="tutor">
      <header>
        <p className="gm-eyebrow">Conversação com IA · Pro</p>
        <h1 className="gm-display">Converse em <em>inglês.</em></h1>
        <p className="gm-sub">Pratique por voz ou texto em situações do dia a dia e do trabalho. O tutor responde, corrige com leveza e deixa uma dica a cada turno.</p>
        {isPro ? null : (
          <div className="gm-actions">
            <Link href="/pro" className="g-pill">Assinar o Pro <ArrowUpRight size={17} aria-hidden="true" /></Link>
            <span className="gm-pro-lock-price"><span>{PRO_PLAN.priceLabel}</span> {PRO_PLAN.periodLabel}</span>
          </div>
        )}
        <nav className="gm-inline-links gm-tutor-index" aria-label="Temas de conversa">
          {groups.map(group => <a key={group.id} className="gm-link" href={`#tutor-${group.id}`}>{group.label}</a>)}
        </nav>
      </header>
      {groups.map(group => {
        const scenarios = TUTOR_SCENARIOS.filter(scenario => scenario.group === group.id)
        return (
          <section key={group.id} className="gm-tutor-group" id={`tutor-${group.id}`} aria-labelledby={`title-${group.id}`}>
            <div className="gm-section-head">
              <h2 id={`title-${group.id}`}>{group.label}</h2>
              <span className="gm-head-meta">{scenarios.length} conversas</span>
            </div>
            <ul className="gm-rows" role="list">
              {scenarios.map(({ id, name, description, level, duration, focus }, index) => (
                <li key={id}>
                  <Link href={`/tutor/${id}`} transitionTypes={navForwardTransitionTypes} prefetch={false} className="gm-row">
                    <span className="gm-row-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                    <span className="gm-row-copy">
                      <span className="gm-row-title">{name}</span>
                      <span className="gm-row-meta">{description}</span>
                      <span className="gm-row-tags"><span><span className="sr-only">Nível </span>{level}</span><span>{duration}</span><span>{focus}</span></span>
                    </span>
                    <ArrowUpRight className="gm-row-arrow" size={17} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
