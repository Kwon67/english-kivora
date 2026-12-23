import Display from '@/components/ui/Display'
import { getCurriculumState } from '@/features/curriculum/lib/curriculumState'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight, Search } from 'lucide-react'
import { navBackTransitionTypes, navForwardTransitionTypes } from '@/lib/navigationTransitions'
import { groupPacksByLevel } from '@/features/cards/lib/packFolders'
import { getNextLearnerLevel } from '@/features/cefr/lib/cefrLevels'
import { getCurriculumGate } from '@/features/learning/lib/levelGate'
import { getRoutinePackIds } from '@/features/study/lib/routineAssignments'
import { getAppDateString } from '@/lib/timezone'
import SwipeDeck from '@/components/scenes/SwipeDeck'
import { normalizePackLevel } from '@/features/cefr/lib/cefrLevels'
import { getDisplayPackDescription } from '@/features/study/lib/packDescription'
import { topicIcon } from '@/lib/topicIcon'
import SkillTree from './SkillTree'

type PackRow = {
  id: string
  name: string
  description: string | null
  level: string | null
  cover_url: string | null
  category: string | null
  curriculum_position: number | null
}

export default async function ExplorePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: packs, error: packsError }, { data: assignments }, curriculumState] = await Promise.all([
    supabase
      .from('packs')
      .select('id, name, description, level, cover_url, category, curriculum_position')
      .or('is_public.eq.true,is_public.is.null')
      .order('curriculum_position', { ascending: true, nullsFirst: false }),
    supabase
      .from('assignments')
      .select('id,pack_id,game_mode,status,assigned_by,assigned_date,created_at,reward_badge_id')
      .eq('user_id', user.id),
    getCurriculumState(user.id),
  ])

  const catalogLoadFailed = Boolean(packsError)
  if (packsError) {
    console.error('Error fetching public packs:', packsError)
  }

  const today = getAppDateString()

  const curriculumLevel = curriculumState.currentLevel
  const gate = getCurriculumGate(curriculumLevel)

  const subscribedPackIds = new Set(getRoutinePackIds(assignments || [], today))
  const typedPacks = (packs || []) as PackRow[]
  const subscribedCount = typedPacks.filter((pack) => subscribedPackIds.has(pack.id)).length
  const levelCount = groupPacksByLevel(typedPacks).length

  // A short hand of collections from the learner's own level that they haven't opened yet.
  const started = new Set((assignments || []).map((assignment) => assignment.pack_id))
  const suggestions = typedPacks.filter((pack) => normalizePackLevel(pack.level) === curriculumLevel && !started.has(pack.id)).slice(0, 5)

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
        <Display>Encontre o próximo <em>treino certo.</em></Display>
        <p className="gm-sub">Coleções de frases por nível e por tema. As do seu nível ficam abertas; as seguintes liberam conforme você avança.</p>
        <div className="gm-actions">
          {!catalogLoadFailed && typedPacks.length > 0 && <a href="#catalog-search" className="g-pill">Buscar por tema<Search size={18} aria-hidden="true" /></a>}
          <Link href="/courses" transitionTypes={navBackTransitionTypes} className="gm-link">Voltar para a trilha</Link>
        </div>
      </header>

      {suggestions.length > 0 && (
        <section className="k-scene k-scene--split" data-tone="sky" data-own-motion aria-labelledby="suggestions-title">
          <div>
            <h2 id="suggestions-title" className="k-scene-title">Combina com o seu {curriculumLevel}</h2>
            <p className="k-scene-note">Coleções do seu nível que você ainda não abriu.{suggestions.length > 1 ? ' Passe os cartões e escolha uma.' : ''}</p>
          </div>
          <SwipeDeck
            label="Coleções sugeridas"
            cards={suggestions.map((pack) => {
              const Icon = topicIcon(pack.name, pack.category)
              return {
                id: pack.id,
                front: <>
                  <span className="k-card-top"><span className="k-card-tag">{curriculumLevel}</span><Icon size={24} strokeWidth={1.5} aria-hidden="true" /></span>
                  <h3 className="k-card-title">{pack.name}</h3>
                  <p className="k-card-copy">{getDisplayPackDescription(pack.description, pack.category ?? '')}</p>
                  <span className="k-card-foot"><Link href={`/explore/pack/${pack.id}`} transitionTypes={navForwardTransitionTypes} prefetch={false} className="g-pill g-pill--small" aria-label={`Ver coleção: ${pack.name}`}>Ver coleção<ArrowRight size={16} aria-hidden="true" /></Link></span>
                </>,
              }
            })}
          />
        </section>
      )}

      {catalogLoadFailed ? (
        <section className="gm-empty-block" role="alert">
          <h2 className="gm-h2">Não foi possível <em>carregar o catálogo.</em></h2>
          <p className="gm-today-copy">Houve um problema ao buscar os packs públicos. Atualize a página ou tente novamente em instantes.</p>
          <div className="gm-actions"><Link href="/explore" className="g-pill g-pill--ghost">Tentar novamente</Link></div>
        </section>
      ) : null}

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

      {!catalogLoadFailed && (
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
    </div>
  )
}
