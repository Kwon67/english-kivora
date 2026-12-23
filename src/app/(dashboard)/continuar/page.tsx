import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import NextStep from '@/components/ui/NextStep'
import ContinuousClient from '@/features/continuous/components/ContinuousClient'
import { loadContinuous, loadLessonRows } from '@/features/continuous/lib/loadContinuous'
import { isAssignmentCompleted } from '@/features/game/lib/assignmentStatus'
import { lessonName } from '@/features/home/lib/dayPath'
import { ensureDailyPlanForUser } from '@/features/study/lib/ensureDailyPlan'
import { isAssignmentInDailyPlan } from '@/features/study/lib/routineAssignments'
import { logger } from '@/lib/logger'
import { createClient } from '@/lib/supabase/server'
import { getAppDateString } from '@/lib/timezone'
import { withTimeout } from '@/lib/withTimeout'

export const dynamic = 'force-dynamic'
export const maxDuration = 60
export const metadata: Metadata = { title: 'Continuar praticando' }

function Rest({ tag, title, mark, copy, href, label }: { tag: string; title: string; mark: string; copy: string; href: string; label: string }) {
  return (
    <div className="gm" data-granola="play">
      <h1 className="sr-only">Modo contínuo</h1>
      <NextStep id="kn-title" className="k-next--page" tag={tag} title={title} mark={mark} copy={copy}>
        <Link href={href} prefetch={false} className="g-pill">{label} <ArrowRight size={18} aria-hidden="true" /></Link>
        {href === '/home' ? null : <Link href="/home" className="gm-link">Voltar ao início</Link>}
      </NextStep>
    </div>
  )
}

/** Modo contínuo: o que a pessoa faz quando as lições de hoje acabaram e ela quer mais. */
export default async function ContinuousPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Sem o plano de hoje pronto, "acabou" não quer dizer nada: ele vem primeiro.
  const plan = await withTimeout(ensureDailyPlanForUser(user.id, user.user_metadata).catch((error) => {
    logger.error('Failed to ensure daily plan before continuous mode', { userId: user.id, error })
    return null
  }), 8_000, null)
  const db = plan?.created ? await createClient({ fresh: true }) : supabase
  const { open, offer, pool } = await loadContinuous(db, { userId: user.id, metadata: user.user_metadata, preparing: plan?.reason === 'personalizing' })
  const today = getAppDateString()

  if (!open) {
    const lessons = await loadLessonRows(db, user.id)
    const pending = lessons.filter((row) => isAssignmentInDailyPlan(row, today) && !isAssignmentCompleted(row.status)).at(-1)
    return pending
      ? <Rest tag="Primeiro" title="Falta a lição de hoje." mark="de hoje." copy={`“${lessonName(pending.packs?.name)}” está pronta. Depois dela, dá pra continuar o quanto quiser.`} href={`/play/${pending.id}`} label="Começar a lição" />
      : <Rest tag="Antes" title="Faça sua primeira lição." mark="primeira lição." copy="O modo contínuo usa as frases que você já conheceu. Ele abre assim que a primeira terminar." href="/home" label="Ir para o início" />
  }
  if (pool.length === 0 && !offer.lesson) {
    return offer.exam
      ? <Rest tag="Você chegou" title={`Hora da prova do ${offer.exam.level}.`} mark={`prova do ${offer.exam.level}.`} copy="Você fez todas as lições do nível. Com 80% de acerto, abre o próximo." href={`/exam/${offer.exam.level}`} label="Ver a prova" />
      : <Rest tag="Por hoje" title="Tudo praticado." mark="praticado." copy="Sua próxima lição chega amanhã." href="/home" label="Voltar ao início" />
  }
  return <ContinuousClient userId={user.id} today={today} offer={offer} pool={pool} />
}
