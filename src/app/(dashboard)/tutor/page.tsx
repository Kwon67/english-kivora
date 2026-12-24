import Display from '@/components/ui/Display'
import Link from 'next/link'
import { ArrowUpRight, Briefcase, Coffee, Handshake, Heart, MessageSquareQuote, Plane, Presentation, Scale, Wrench, type LucideIcon } from 'lucide-react'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import { TUTOR_SCENARIOS } from '@/features/tutor/lib/scenarios'
import { topicIcon } from '@/lib/topicIcon'
import TalkPreview from '@/features/tutor/components/TalkPreview'
import TopicMark from '@/components/ui/TopicMark'
import { createClient } from '@/lib/supabase/server'
import { getProAccess } from '@/features/billing/lib/proGate'
import { PRO_PLAN } from '@/features/billing/lib/proPlan'

/** Cada conversa mostra o ícone do seu assunto, solto, sem número nem fundo colorido. */
const SCENARIO_ICONS: Record<string, LucideIcon> = {
  'meet-and-greet': Handshake,
  'coffee-shop': Coffee,
  'job-interview': Briefcase,
  'professional-pitch': Presentation,
  negotiation: Scale,
  'giving-opinion': MessageSquareQuote,
  'workplace-problem': Wrench,
  airport: Plane,
  'first-date': Heart,
}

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
        <Display>Converse em <em>inglês.</em></Display>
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
      {/* Quem ainda não assina vê primeiro como funciona. Quem já é Pro cai direto nas conversas. */}
      {isPro ? null : <TalkPreview />}
      {groups.map(group => {
        const scenarios = TUTOR_SCENARIOS.filter(scenario => scenario.group === group.id)
        return (
          <section key={group.id} className="gm-tutor-group" id={`tutor-${group.id}`} aria-labelledby={`title-${group.id}`}>
            <div className="gm-section-head">
              <h2 id={`title-${group.id}`}>{group.label}</h2>
              <span className="gm-head-meta">{scenarios.length} conversas</span>
            </div>
            <ul className="gm-rows" role="list">
              {scenarios.map(({ id, name, description, level, duration, focus }) => (
                <li key={id}>
                  <Link href={`/tutor/${id}`} transitionTypes={navForwardTransitionTypes} prefetch={false} className="gm-row">
                    <TopicMark icon={SCENARIO_ICONS[id] ?? topicIcon(name)} />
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
      {isPro ? <TalkPreview /> : null}
    </div>
  )
}
