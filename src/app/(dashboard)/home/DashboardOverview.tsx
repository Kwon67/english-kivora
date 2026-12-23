import Link from '@/components/navigation/WorkspaceLink'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import Display from '@/components/ui/Display'
import NextStep from '@/components/ui/NextStep'
import StopLine from '@/components/ui/StopLine'
import { phrases, type DayPath } from '@/features/home/lib/dayPath'
import { ArrowRight, ArrowUpRight, MessageCircle, RotateCcw, Zap } from 'lucide-react'

type Props = {
  username: string | null; level: string; day: DayPath; dayLine: string;
  ahead?: string | null; streak: number; due: number; reviewed: number; kicker: string;
  action: { href: string; label: string; title: string; mark?: string; description: string; icon?: LucideIcon };
  secondary?: ReactNode; plan: ReactNode; trail: ReactNode;
}

/** Trilhas: greeting, the one next step straight on the page, where the path stands, how today is going and other rhythms. */
export default function DashboardOverview({ username, level, day, dayLine, ahead, streak, due, reviewed, kicker, action, secondary, plan, trail }: Props) {
  const raw = username?.trim().split(/\s+/)[0] || 'estudante'
  const name = raw.charAt(0).toUpperCase() + raw.slice(1)
  const modes = [
    { href: '/review', title: 'Revisar', meta: due > 0 ? `${due} ${due === 1 ? 'frase esperando' : 'frases esperando'}` : 'Revisão em dia', icon: RotateCcw, badge: due > 0 ? String(due > 99 ? '99+' : due) : undefined },
    { href: '/tutor', title: 'Conversar', meta: 'Voz ou texto com IA', icon: MessageCircle, badge: undefined },
    { href: '/blitz', title: 'Jogar Blitz', meta: 'Um desafio rápido', icon: Zap, badge: undefined },
  ]

  return <>
    <header>
      <p className="gm-eyebrow">Trilha {level} · {streak} {streak === 1 ? 'dia seguido' : 'dias seguidos'}</p>
      <Display>Vamos praticar, <em>{name}?</em></Display>
    </header>

    <NextStep className="k-next--page" id="next-step-title" tag={kicker} title={action.title} mark={action.mark} copy={action.description}>
      <Link href={action.href} prefetch={false} className="g-pill" data-testid="continue-learning">{action.label}<ArrowRight size={18} aria-hidden="true" /></Link>
      {secondary}
    </NextStep>

    {trail}

    <section aria-labelledby="today-title">
      <h2 id="today-title" className="k-title k-title--sm">Seu dia <em>{day.done ? 'está feito.' : 'até aqui.'}</em></h2>
      <p className="k-line">{dayLine}</p>
      {ahead ? <p className="k-line">{ahead}</p> : null}
      <StopLine states={day.stops.map(stop => stop.state)} label={`${day.stops.filter(stop => stop.state === 'done').length} de ${day.stops.length - 1} etapas de hoje feitas`} />
      <p className="k-line k-line--foot">{reviewed > 0 ? `Você já reviu ${phrases(reviewed)} hoje` : 'Nenhuma frase revista hoje'}{due > 0 ? `, e ${due === 1 ? 'tem 1 esperando' : `tem ${due} esperando`}.` : '.'}</p>
      <div className="gm-inline-links">{plan}<Link href="/history" className="gm-link">Ver progresso</Link></div>
    </section>

    <section aria-labelledby="practice-title">
      <div className="gm-section-head"><h2 id="practice-title">Mude o ritmo</h2><Link href="/explore" className="gm-link">Explorar</Link></div>
      <nav className="gc-modes" aria-label="Outros jeitos de praticar">
        {modes.map(mode => <Link key={mode.href} href={mode.href} className="gc-mode" data-badge={mode.badge}>
          <span className="gc-mode-icon" aria-hidden="true"><mode.icon size={19} strokeWidth={1.7} /></span>
          <strong>{mode.title}</strong>
          <small>{mode.meta}</small>
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>)}
      </nav>
    </section>
  </>
}
