import Link from '@/components/navigation/WorkspaceLink'
import type { LucideIcon } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import Display from '@/components/ui/Display'
import { ArrowRight, ArrowUpRight, MessageCircle, RotateCcw, Sprout, Zap } from 'lucide-react'

type Props = {
  username: string | null; level: string; completionRate: number;
  streak: number; due: number; reviewed: number; kicker: string;
  action: { href: string; label: string; title: string; description: string; icon?: LucideIcon };
  secondary?: ReactNode; plan: ReactNode; trail: ReactNode;
}

function Meter({ value, label }: { value: number; label: string }) {
  return <div className="gm-meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><span style={{ transform: `scaleX(${value / 100})` }} /></div>
}

/** Trilhas: greeting, the one next step, today's numbers, other rhythms and where the path stands. */
export default function DashboardOverview({ username, level, completionRate, streak, due, reviewed, kicker, action, secondary, plan, trail }: Props) {
  const dailyPercent = Math.max(0, Math.min(100, completionRate))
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
      <div className="gc-next">
        <span className="gc-next-label">{kicker}</span>
        <h2>{action.title}</h2>
        <div className="gm-actions">
          <Link href={action.href} prefetch={false} className="g-pill" data-testid="continue-learning">{action.label}<ArrowRight size={18} aria-hidden="true" /></Link>
          {secondary}
        </div>
        <Sprout className="gc-next-leaf" strokeWidth={1} aria-hidden="true" />
      </div>
    </header>

    {trail}

    <section className="gc-card" aria-labelledby="today-title">
      <div className="gm-section-head"><h2 id="today-title">Hoje</h2><span className="gm-head-meta">{dailyPercent}% do plano</span></div>
      <Meter value={dailyPercent} label="Plano diário concluído" />
      <dl className="gm-stats gm-stats--flush" style={{ '--gm-cols': 2 } as CSSProperties}>
        <div><dt>Para revisar</dt><dd>{due}</dd></div>
        <div><dt>Revisadas hoje</dt><dd>{reviewed}</dd></div>
      </dl>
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
