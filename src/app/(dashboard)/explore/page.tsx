import { getCurriculumState } from '@/features/curriculum/lib/curriculumState'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import { groupPacksByLevel } from '@/features/cards/lib/packFolders'
import { getNextLearnerLevel } from '@/features/cefr/lib/cefrLevels'
import { getCurriculumGate } from '@/features/learning/lib/levelGate'
import { getRoutinePackIds } from '@/features/study/lib/routineAssignments'
import { getAppDateString } from '@/lib/timezone'
import { buildLearningPath, summarizePackProgress } from '@/features/study/lib/learningPath'
import { isAssignmentCompleted } from '@/features/game/lib/assignmentStatus'
import { getBambooProgress } from '@/features/explore/lib/bambooProgress'
import SkillTree from './SkillTree'
import BambooLevels from './BambooLevels'

type PackRow = {
  id: string
  name: string
  description: string | null
  level: string | null
  cover_url: string | null
  category: string | null
  curriculum_position: number | null
}

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  // `?como=membro`: o admin confere o bambu exatamente como o membro vê (com o progresso do próprio admin).
  const { como } = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  const isAdmin = profile?.role === 'admin'

  // O membro vê só o bambu: quanto de verde ele já tem, do A1 ao C2. O catálogo é coisa do admin.
  if (!isAdmin || como === 'membro') {
    const [curriculum, { data: memberPacks }, { data: memberAssignments }] = await Promise.all([
      getCurriculumState(user.id),
      supabase.from('packs').select('id,name,description,level,category,curriculum_position,created_at').eq('is_public', true),
      supabase.from('assignments').select('id,pack_id,status,assigned_date,created_at').eq('user_id', user.id),
    ])
    const path = buildLearningPath({
      packs: memberPacks || [],
      progress: summarizePackProgress(memberAssignments || [], isAssignmentCompleted),
      passedLevels: curriculum.passed,
      currentLevel: curriculum.currentLevel,
    })
    const progress = getBambooProgress({
      currentLevel: curriculum.currentLevel,
      passedLevels: curriculum.passed,
      doneCount: path.doneCount,
      totalCount: path.totalCount,
    })

    return (
      <div className="gm kb-page" data-granola="explore" data-own-motion>
        <h1 className="sr-only">Explorar</h1>
        <BambooLevels progress={progress} />
      </div>
    )
  }

  const { data: packs, error: packsError } = await supabase
    .from('packs')
    .select('id, name, description, level, cover_url, category, curriculum_position')
    .or('is_public.eq.true,is_public.is.null')
    .order('curriculum_position', { ascending: true, nullsFirst: false })

  const catalogLoadFailed = Boolean(packsError)
  if (packsError) {
    console.error('Error fetching public packs:', packsError)
  }

  const today = getAppDateString()

  const { data: assignments } = await supabase
    .from('assignments')
    .select('id,pack_id,game_mode,status,assigned_by,assigned_date,created_at,reward_badge_id')
    .eq('user_id', user.id)

  const curriculumLevel = (await getCurriculumState(user.id)).currentLevel
  const gate = getCurriculumGate(curriculumLevel)

  const subscribedPackIds = new Set(getRoutinePackIds(assignments || [], today))
  const typedPacks = (packs || []) as PackRow[]
  const subscribedCount = typedPacks.filter((pack) => subscribedPackIds.has(pack.id)).length
  const levelCount = groupPacksByLevel(typedPacks).length

  const beginnerCount = typedPacks.filter((pack) => {
    const lvl = (pack.level || '').toUpperCase()
    return lvl.includes('A1') || lvl.includes('A2')
  }).length

  const intermediateCount = typedPacks.filter((pack) => {
    const lvl = (pack.level || '').toUpperCase()
    return lvl.includes('B1') || lvl.includes('B2') || lvl.includes('C1') || lvl.includes('C2')
  }).length

  return (
    <div className="gm gm-explore" data-granola="explore">
      <header>
        <p className="gm-eyebrow">Explorar · {typedPacks.length} coleções</p>
        <h1 className="gm-display">Encontre o próximo <em>treino certo.</em></h1>
        <p className="gm-sub">Coleções de frases por nível e por tema. As do seu nível ficam abertas; as seguintes liberam conforme você avança.</p>
        <div className="gm-actions">
          <Link href="/home" transitionTypes={navForwardTransitionTypes} className="g-pill">Plano de hoje<ArrowRight size={18} aria-hidden="true" /></Link>
          {!catalogLoadFailed && typedPacks.length > 0 && <a href="#catalog-search" className="gm-link">Ir para busca</a>}
        </div>
      </header>

      {catalogLoadFailed ? (
        <section className="gm-empty-block" role="alert">
          <h2 className="gm-h2">Não foi possível <em>carregar o catálogo.</em></h2>
          <p className="gm-today-copy">Houve um problema ao buscar os packs públicos. Atualize a página ou tente novamente em instantes.</p>
          <div className="gm-actions"><Link href="/explore" className="g-pill g-pill--ghost">Tentar novamente</Link></div>
        </section>
      ) : (
        <dl className="gm-stats" aria-label="Resumo do catálogo">
          {[
            { label: 'Coleções', value: typedPacks.length },
            { label: 'Na rotina', value: subscribedCount },
            { label: 'Iniciante', value: beginnerCount },
            { label: 'B1 em diante', value: intermediateCount },
          ].map(({ label, value }) => (
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      )}

      {!catalogLoadFailed && (
        <section id="packs" aria-labelledby="packs-title">
          <div className="gm-section-head">
            <h2 id="packs-title">Por nível</h2>
            <span className="gm-head-meta">{levelCount} níveis{gate.stretch ? ` · desafios ${gate.stretch}` : ''}</span>
          </div>
          <SkillTree
            packs={typedPacks}
            subscribedPackIds={Array.from(subscribedPackIds)}
            gate={gate}
            recommendedLevel={curriculumLevel}
            nextStepLevel={getNextLearnerLevel(curriculumLevel) ?? curriculumLevel}
            assessing={false}
          />
        </section>
      )}
    </div>
  )
}
