import Display from '@/components/ui/Display'
import { getCurriculumState } from '@/features/curriculum/lib/curriculumState'
import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Check, Lock } from 'lucide-react'
import { getPackFolderLabel } from '@/features/cards/lib/packFolders'
import { isPackInRoutine } from '@/features/study/lib/routineAssignments'
import { normalizePackLevel } from '@/features/cefr/lib/cefrLevels'
import { getCurriculumGate, getPackLockReason } from '@/features/learning/lib/levelGate'
import { getAppDateString } from '@/lib/timezone'
import StartLessonButton from '@/features/study/components/StartLessonButton'
import { isAssignmentCompleted } from '@/features/game/lib/assignmentStatus'
import SwipeDeck from '@/components/scenes/SwipeDeck'

export default async function PackDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: pack, error } = await supabase
    .from('packs')
    .select('id, name, description, level, category, created_at, is_public')
    .eq('id', id)
    .single()

  if (error && !['PGRST116','22P02'].includes(error.code)) throw new Error('Não foi possível carregar este pack. Tente novamente.')
  if (!pack) notFound()

  const today = getAppDateString()
  const [{ data: cards, error: sampleError }, { data: assignments }, curriculumState] = await Promise.all([
    supabase
      .from('cards')
      .select('english_phrase, portuguese_translation')
      .eq('pack_id', pack.id)
      .limit(5),
    supabase
      .from('assignments')
      .select('id,pack_id,game_mode,status,assigned_by,assigned_date,created_at,reward_badge_id')
      .eq('user_id', user.id)
      .eq('pack_id', pack.id),
    getCurriculumState(user.id),
  ])

  const isSubscribed = isPackInRoutine(assignments || [], pack.id, today)
  const lockReason = getPackLockReason(pack.level, getCurriculumGate(curriculumState.currentLevel))
  const folderLabel = getPackFolderLabel(pack)

  const done = (assignments || []).some((row) => isAssignmentCompleted(row.status))
  const status = lockReason
    ? `Trancado · ${normalizePackLevel(pack.level)}`
    : isSubscribed ? 'No seu plano de hoje' : done ? 'Você já praticou' : 'Liberado no seu nível'
  const StatusIcon = lockReason ? Lock : Check

  return (
    <div className="gm gm-pack" data-granola="explore">
      <Link href="/explore" className="gm-back"><ArrowLeft size={16} aria-hidden="true" />Explorar</Link>
      <header>
        <p className="gm-eyebrow">{pack.level || 'Básico'} · {folderLabel}</p>
        <Display className="gm-display--md">{pack.name}</Display>
        {pack.description && <p className="gm-sub">{pack.description}</p>}
        <p className="gm-pack-status" data-state={lockReason ? 'locked' : isSubscribed ? 'current' : 'open'}><StatusIcon size={15} aria-hidden="true" />{status}</p>
        {lockReason ? <>
          <p className="gm-note">{lockReason}</p>
          <div className="gm-actions"><Link href="/courses" className="g-pill">Ir para a sua trilha<ArrowRight size={18} aria-hidden="true" /></Link></div>
        </> : pack.is_public ? <div className="gm-actions">
          <StartLessonButton packId={pack.id} className="g-pill" icon={<ArrowRight size={18} aria-hidden="true" />} data-testid="pack-start">{done ? 'Praticar de novo' : 'Começar a lição'}</StartLessonButton>
        </div> : null}
      </header>

      {!sampleError && cards?.length ? (
        <section className="k-scene k-scene--split" data-tone="sand" data-own-motion aria-labelledby="pack-try-title">
          <div>
            <h2 id="pack-try-title" className="k-scene-title">Experimente antes</h2>
            <p className="k-scene-note">Leia, tente lembrar em português e vire o cartão.</p>
          </div>
          <SwipeDeck
            label={`Frases de ${pack.name}`}
            nextLabel="Outra frase"
            cards={cards.map((card, index) => ({
              id: String(index),
              front: <>
                <span className="k-card-top"><span className="k-card-tag">EN</span></span>
                <p className="k-card-title" lang="en">{card.english_phrase}</p>
              </>,
              back: <>
                <span className="k-card-top"><span className="k-card-tag">PT</span></span>
                <p className="k-card-title">{card.portuguese_translation}</p>
                <p className="k-card-copy" lang="en">{card.english_phrase}</p>
              </>,
            }))}
          />
        </section>
      ) : null}

      <section aria-labelledby="pack-sample-title">
        <div className="gm-section-head"><h2 id="pack-sample-title">Amostra do conteúdo</h2>{cards?.length ? <span className="gm-head-meta">{cards.length} frases</span> : null}</div>
        {sampleError ? (
          <p role="alert" className="gm-note">Não foi possível carregar os exemplos. Atualize a página para tentar novamente.</p>
        ) : cards?.length ? (
          <ol role="list" className="gm-rows gm-sample">
            {cards.map((card, index) => (
              <li key={index} className="gm-row gm-row--sample gm-row--plain">
                <span className="gm-row-copy">
                  <span className="gm-row-title" lang="en">{card.english_phrase}</span>
                  <span className="gm-row-meta" lang="pt-BR">{card.portuguese_translation}</span>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="gm-note">Esta coleção ainda não tem exemplos disponíveis.</p>
        )}
      </section>
    </div>
  )
}
