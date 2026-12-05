import Link from '@/components/navigation/WorkspaceLink'
import type { LucideIcon } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { ArrowRight, ArrowUpRight } from 'lucide-react'

type Props = {
  username: string | null; level: string; estimatedLevel?: string | null; completed: number; total: number; completionRate: number;
  streak: number; due: number; reviewed: number; pending: number; kicker: string;
  action: { href: string; label: string; title: string; description: string; icon?: LucideIcon };
  secondary?: ReactNode; plan: ReactNode;
}

function Meter({ value, label }: { value: number; label: string }) {
  return <div className="gm-meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><span style={{ transform: `scaleX(${value / 100})` }} /></div>
}

/** Trilhas: greeting, the one next step, today's numbers, other rhythms and where the path stands. */
export default function DashboardOverview({ username, level, estimatedLevel, completed, total, completionRate, streak, due, reviewed, pending, kicker, action, secondary, plan }: Props) {
  const coursePercent = total > 0 ? Math.max(0, Math.min(100, Math.round(completed / total * 100))) : 0
  const dailyPercent = Math.max(0, Math.min(100, completionRate))
  const raw = username?.trim().split(/\s+/)[0] || 'estudante'
  const name = raw.charAt(0).toUpperCase() + raw.slice(1)
  const modes = [
    { href: '/review', title: 'Revisar', meta: due > 0 ? `${due} ${due === 1 ? 'frase esperando' : 'frases esperando'}` : 'Revisão em dia' },
    { href: '/tutor', title: 'Conversar', meta: 'Voz ou texto com IA' },
    { href: '/blitz', title: 'Jogar Blitz', meta: 'Um desafio rápido' },
  ]

  return <>
    <header>
      <p className="gm-eyebrow">Trilha {level} · {streak} {streak === 1 ? 'dia seguido' : 'dias seguidos'}</p>
      <h1 className="gm-display">Vamos praticar, <em>{name}?</em></h1>
      <p className="gm-sub"><span className="gm-sub-lead">{kicker}.</span> {action.title}</p>
      <div className="gm-actions">
        <Link href={action.href} prefetch={false} className="g-pill" data-testid="continue-learning">{action.label}<ArrowRight size={18} aria-hidden="true" /></Link>
        {secondary}
      </div>
    </header>

    <section aria-labelledby="today-title">
      <div className="gm-section-head"><h2 id="today-title">Hoje</h2><span className="gm-head-meta">{dailyPercent}% do plano</span></div>
      <Meter value={dailyPercent} label="Plano diário concluído" />
      <dl className="gm-stats gm-stats--flush" style={{ '--gm-cols': 2 } as CSSProperties}>
        <div><dt>Para revisar</dt><dd>{due}</dd></div>
        <div><dt>Revisadas hoje</dt><dd>{reviewed}</dd></div>
      </dl>
      <div className="gm-inline-links">{plan}</div>
    </section>

    <section aria-labelledby="practice-title">
      <div className="gm-section-head"><h2 id="practice-title">Mude o ritmo</h2><Link href="/explore" className="gm-link">Todas as lições</Link></div>
      <nav className="gm-rows" aria-label="Outros jeitos de praticar">
        {modes.map((mode, index) => <Link key={mode.href} href={mode.href} className="gm-row">
          <span className="gm-row-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
          <span><span className="gm-row-title">{mode.title}</span><span className="gm-row-meta">{mode.meta}</span></span>
          <ArrowUpRight size={18} className="gm-row-arrow" aria-hidden="true" />
        </Link>)}
      </nav>
    </section>

    <section aria-labelledby="path-summary-title">
      <div className="gm-section-head"><h2 id="path-summary-title">Nível {level}</h2><span className="gm-head-meta">{completed} de {total} lições</span></div>
      <Meter value={coursePercent} label="Lições concluídas no nível" />
      <div className="gm-inline-links">
        <a href="#trilha" className="gm-link">{pending > 0 ? 'Continuar a trilha' : 'Ver trilha'} <ArrowRight size={15} aria-hidden="true" /></a>
        <Link href="/history" className="gm-link">Ver progresso</Link>
      </div>
      <p className="gm-note">Nível estimado: {estimatedLevel || 'em observação'}. A trilha conta lições concluídas; o uso do inglês é acompanhado à parte.</p>
    </section>
  </>
}
