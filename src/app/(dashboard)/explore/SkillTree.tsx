'use client'

import Link from 'next/link'
import { Lock, ChevronRight, ChevronDown, Search, X } from 'lucide-react'
import TopicMark from '@/components/ui/TopicMark'
import Unfold from '@/components/motion/Unfold'
import { topicIcon } from '@/lib/topicIcon'
import { normalizePackLevel, type LearnerCefrLevel } from '@/features/cefr/lib/cefrLevels'
import { getPackLockReason, type LevelGate } from '@/features/learning/lib/levelGate'
import { useRef, useState } from 'react'
import { groupPacksByLevel } from '@/features/cards/lib/packFolders'
import { filtrarPacks, listarCategorias } from '@/features/explore/lib/packFiltering'
import { stagger } from '@/lib/stagger'

type PackRow = {
  id: string
  name: string
  description: string | null
  level: string | null
  cover_url: string | null
  category: string | null
  curriculum_position?: number | null
}

interface SkillTreeProps {
  packs: PackRow[]
  subscribedPackIds: string[]
  /** Regra de nível: decide o que aparece liberado e o que aparece com cadeado. */
  gate: LevelGate
  recommendedLevel?: LearnerCefrLevel | null
  nextStepLevel?: LearnerCefrLevel | null
  assessing?: boolean
}

const levelOrder: Record<string, number> = { 'A1': 1, 'A2': 2, 'B1': 3, 'B2': 4, 'C1': 5, 'C2': 6 }
const getLevelWeight = (level: string | null) => {
  const l = (level || '').toUpperCase()
  for (const key in levelOrder) {
    if (l.includes(key)) return levelOrder[key]
  }
  return 99
}

export default function SkillTree({
  packs,
  subscribedPackIds,
  gate,
  recommendedLevel = null,
  nextStepLevel = null,
  assessing = false,
}: SkillTreeProps) {
  const [catalogMode, setCatalogMode] = useState<'full' | 'recommended'>('full')
  const [busca, setBusca] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const [categoria, setCategoria] = useState<string | null>(null)
  // Níveis que a pessoa abriu à mão. O do nível dela já nasce aberto (ver `abertoPorPadrao`).
  const [abertos, setAbertos] = useState<Record<string, boolean>>({})

  if (!packs || packs.length === 0) {
    return <p className="gm-note">Nenhuma coleção publicada ainda. Volte mais tarde para ver novas sugestões.</p>
  }

  const subscribedSet = new Set(subscribedPackIds)
  const showingRecommended = catalogMode === 'recommended' && Boolean(recommendedLevel)
  const visiblePacks = showingRecommended
    ? packs.filter((pack) => {
        const packLevel = normalizePackLevel(pack.level)
        if (packLevel === recommendedLevel) return true
        if (nextStepLevel && packLevel === nextStepLevel) return true
        return false
      })
    : packs
  const categorias = listarCategorias(packs)
  const filtrados = filtrarPacks(visiblePacks, { query: busca, category: categoria })
  const filtroAtivo = busca.trim().length > 0 || categoria !== null

  // Com filtro ativo, nível sem resultado só polui — some em vez de virar seção vazia.
  const folders = groupPacksByLevel(filtrados, {
    includeEmptyLevels: !showingRecommended && !filtroAtivo,
  })

  /**
   * Que seções começam abertas.
   *
   * Com 105 coleções, abrir os seis níveis de uma vez rende quase 38 mil pixels de rolagem e
   * enterra justamente o material do nível da pessoa. Então abre-se o nível dela e o próximo —
   * o resto fica a um clique. Quando há filtro, tudo abre: quem buscou quer ver o que achou.
   */
  const abertoPorPadrao = (folderId: string, label: string) => {
    if (filtroAtivo || showingRecommended) return true
    const alvo = `${folderId} ${label}`.toUpperCase()
    // Só o nível da pessoa. Abrir também o "próximo passo" parecia gentil e dobrava a página:
    // B1 e B2 juntos somam 46 coleções, 21 telas de rolagem. O próximo nível já é anunciado no
    // texto acima e fica a um clique — não precisa estar desenrolado na frente.
    if (recommendedLevel && alvo.includes(recommendedLevel)) return true
    // Sem nível detectado ainda, abre do começo para não mostrar uma parede fechada.
    return !recommendedLevel && alvo.includes('A1')
  }

  const estaAberto = (folderId: string, label: string) =>
    abertos[folderId] ?? abertoPorPadrao(folderId, label)

  return (
    <div className="gm-catalog">
      {(recommendedLevel || assessing) && (
        <div className="gm-catalog-scope">
          <p className="gm-today-copy">
            {assessing
              ? 'Estamos medindo seu nível nas revisões e lições. Continue praticando para acompanhar sua evolução de A1 a C2.'
              : <><strong>Seu nível: {recommendedLevel}.</strong> {nextStepLevel ? `Avance nas lições do seu nível antes de passar para ${nextStepLevel}.` : 'Continue consolidando as habilidades do seu nível.'}</>}
          </p>
          {!assessing && recommendedLevel ? (
            <div className="gm-tabs" role="group" aria-label="Escopo do catálogo">
              <button type="button" onClick={() => setCatalogMode('full')} aria-pressed={!showingRecommended}>Todas</button>
              <button type="button" onClick={() => setCatalogMode('recommended')} aria-pressed={showingRecommended}>Recomendadas</button>
            </div>
          ) : null}
        </div>
      )}

      <div className="gm-search" role="search" aria-label="Catálogo">
        <Search aria-hidden="true" size={17} />
        <input
          id="catalog-search"
          ref={searchRef}
          type="search"
          value={busca}
          onChange={(event) => setBusca(event.target.value)}
          placeholder="Buscar por tema, situação ou nível"
          aria-label="Buscar no catálogo"
        />
        {busca ? (
          <button type="button" onClick={() => { setBusca(''); searchRef.current?.focus() }} aria-label="Limpar busca">
            <X size={16} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <details className="gm-fold gm-catalog-themes">
        <summary>Filtrar por tema{categoria && <span className="gm-head-meta">{categoria}</span>}</summary>
        <div className="gm-filter-chips" {...stagger({ variant: 'pop', delay: 80, step: 35, max: 10 })}>
          <button type="button" onClick={() => setCategoria(null)} aria-pressed={categoria === null}>Todos os temas</button>
          {categorias.map((item) => (
            <button key={item.name} type="button" onClick={() => setCategoria(categoria === item.name ? null : item.name)} aria-pressed={categoria === item.name}>
              {item.name}<small>{item.count}</small>
            </button>
          ))}
        </div>
      </details>

      {filtroAtivo ? (
        <p className="gm-note" aria-live="polite">
          {filtrados.length === 0
            ? 'Nenhuma coleção encontrada.'
            : `${filtrados.length} ${filtrados.length === 1 ? 'coleção encontrada' : 'coleções encontradas'}.`}
        </p>
      ) : null}

      {showingRecommended && visiblePacks.length === 0 ? (
        <div className="gm-catalog-scope">
          <p className="gm-today-copy">Nenhuma coleção neste filtro ainda. Mostre o catálogo completo ou aguarde novas coleções no seu nível.</p>
          <button type="button" onClick={() => setCatalogMode('full')} className="gm-link">Todas</button>
        </div>
      ) : null}

      <div className="gm-path">
      {folders.map((folder) => {
        const sortedPacks = [...folder.packs].sort(
          (a, b) => getLevelWeight(a.level) - getLevelWeight(b.level)
            || (a.curriculum_position ?? Number.MAX_SAFE_INTEGER) - (b.curriculum_position ?? Number.MAX_SAFE_INTEGER)
            || a.name.localeCompare(b.name, 'pt-BR')
        )

        const aberto = estaAberto(folder.id, folder.label)
        const idConteudo = `nivel-${folder.id}`

        return (
          <section key={folder.id} className="gm-unit" aria-label={folder.label}>
            <button
              type="button"
              onClick={() => setAbertos((atual) => ({ ...atual, [folder.id]: !aberto }))}
              aria-expanded={aberto}
              aria-controls={idConteudo}
              className="gm-unit-head"
            >
              <span><strong>{folder.label}</strong><small>{folder.packs.length} {folder.packs.length === 1 ? 'coleção' : 'coleções'}</small></span>
              <ChevronDown size={18} className={aberto ? 'gm-chevron rotate-180' : 'gm-chevron'} aria-hidden="true" />
            </button>

            <Unfold open={aberto} id={idConteudo} className="gm-unit-body">
            {() => sortedPacks.length > 0 ? (
              <ul className="gm-rows" role="list">
                {sortedPacks.map(pack => {
                  const isSubscribed = subscribedSet.has(pack.id)
                  const lockReason = getPackLockReason(pack.level, gate)

                  return (
                    <li key={pack.id}>
                      <Link href={`/explore/pack/${pack.id}`} className="gm-row" data-state={lockReason ? 'locked' : isSubscribed ? 'current' : undefined} prefetch={false}>
                        <TopicMark icon={lockReason ? Lock : topicIcon(pack.name, pack.category)} />
                        <span className="gm-row-copy">
                          <span className="gm-row-title">{pack.name}</span>
                          {pack.description && <span className="gm-row-meta">{pack.description}</span>}
                          <span className="gm-row-tags"><span>{pack.level || 'A1-A2'}</span><span title={lockReason || undefined}>{lockReason ? `Requer ${normalizePackLevel(pack.level)}` : isSubscribed ? 'No seu plano' : 'Liberado'}</span></span>
                        </span>
                        <ChevronRight className="gm-row-arrow" size={17} aria-hidden="true" />
                      </Link>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="gm-note">Ainda não há coleções publicadas neste nível.</p>
            )}
            </Unfold>
          </section>
        )
      })}
      </div>
    </div>
  )
}
