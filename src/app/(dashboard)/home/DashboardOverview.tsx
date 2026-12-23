import Link from '@/components/navigation/WorkspaceLink'
import type { ReactNode } from 'react'
import Display from '@/components/ui/Display'
import StopLine from '@/components/ui/StopLine'
import { phrases, type DayPath } from '@/features/home/lib/dayPath'

type Props = {
  level: string; day: DayPath; dayLine: string;
  ahead?: string | null; streak: number; due: number; reviewed: number;
  /** O próximo passo do Início. Aqui ele é um atalho ao lado da trilha, nunca uma cópia dela. */
  action: { href: string; label: string };
  plan: ReactNode; trail: ReactNode; lessons: ReactNode; more: ReactNode;
}

/**
 * Trilha: quem toca nela quer as lições. O caminho com o botão da próxima vem primeiro, a lista logo abaixo, depois os
 * outros jeitos de praticar e, no fim, como está o dia. O que fazer agora continua sendo assunto do Início.
 */
export default function DashboardOverview({ level, day, dayLine, ahead, streak, due, reviewed, action, plan, trail, lessons, more }: Props) {
  const onward = action.href === '/continuar' || action.href.startsWith('/exam')
  return <>
    <header>
      <p className="gm-eyebrow">Trilha {level} · {streak} {streak === 1 ? 'dia seguido' : 'dias seguidos'}</p>
      <Display>Sua <em>trilha.</em></Display>
      {due > 0 || onward ? <div className="gm-inline-links">
        {onward ? <Link href={action.href} prefetch={false} className="gm-link">{action.label}</Link> : null}
        {due > 0 ? <Link href="/review" prefetch={false} className="gm-link">Revisar {phrases(due)}</Link> : null}
      </div> : null}
    </header>

    {trail}
    {lessons}
    {more}

    <section aria-labelledby="today-title">
      <h2 id="today-title" className="k-title k-title--sm">Seu dia <em>{day.done ? 'está feito.' : 'até aqui.'}</em></h2>
      <p className="k-line">{dayLine}</p>
      {ahead ? <p className="k-line">{ahead}</p> : null}
      <StopLine states={day.stops.map(stop => stop.state)} label={`${day.stops.filter(stop => stop.state === 'done').length} de ${day.stops.length - 1} etapas de hoje feitas`} />
      <p className="k-line k-line--foot">{reviewed > 0 ? `Você já reviu ${phrases(reviewed)} hoje` : 'Nenhuma frase revista hoje'}{due > 0 ? `, e ${due === 1 ? 'tem 1 esperando' : `tem ${due} esperando`}.` : '.'}</p>
      <div className="gm-inline-links">{plan}<Link href="/history" className="gm-link">Ver progresso</Link></div>
    </section>
  </>
}
