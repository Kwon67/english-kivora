'use client'

import Display from '@/components/ui/Display'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Unfold from '@/components/motion/Unfold'
import { ArrowRight, Plus, Search } from 'lucide-react'
import AccountAreaNav from '@/features/profile/components/AccountAreaNav'
import SwipeDeck from '@/components/scenes/SwipeDeck'
import type { UserPackSummary } from '@/features/profile/components/UserPacksManager'

const loadTools = () => import('@/features/profile/components/UserPacksManager')

export type CollectionWord = { id: string; packId: string; en: string; pt: string }

type Props = {
  packs: UserPackSummary[]
  totalCards: number
  words?: CollectionWord[]
  loadError?: boolean
  query?: string
  page?: number
  matchCount?: number
}

function wordCount(count: number) {
  return `${count} ${count === 1 ? 'palavra' : 'palavras'}`
}

export default function LibraryWorkspace({
  packs, totalCards, words = [], loadError = false, query = '', page = 1, matchCount = words.length,
}: Props) {
  const [tools, setTools] = useState(false)
  // The tools open once they are here, so the block grows a single time and to its real size.
  const [Tools, setToolsView] = useState<Awaited<ReturnType<typeof loadTools>>['default'] | null>(null)
  const reachTools = useRef(false)
  const [toolsFailed, setToolsFailed] = useState(false)
  const [creationOpen, setCreationOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (Tools || !tools) return
    let current = true
    loadTools().then(
      (loaded) => { if (current) { setToolsFailed(false); setToolsView(() => loaded.default) } },
      () => { if (current) { setToolsFailed(true); setTools(false) } },
    )
    return () => { current = false }
  }, [Tools, tools])
  // On a phone the tools open below the fold: without going there, the button seems to do nothing.
  useEffect(() => {
    if (!Tools || !tools || !reachTools.current) return
    reachTools.current = false
    const box = document.getElementById('collection-tools')
    if (!box || box.getBoundingClientRect().top < innerHeight * 0.6) return
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: scrollY + box.getBoundingClientRect().top - 96, behavior: calm ? 'instant' : 'smooth' })
  }, [Tools, tools])
  // "Criar coleção" chega por aqui com o destino no endereço: as ferramentas já abrem no lugar certo.
  useEffect(() => {
    if (window.location.hash !== '#user-packs-title') return
    setTools(true)
    setCreationOpen(true)
  }, [])
  const filtered = packs.map(pack => ({ ...pack, words: words.filter(word => word.packId === pack.id) }))
    .filter(pack => pack.words.length > 0 || (!query && pack.cardCount === 0))
  const pageLink = (number: number) => `/library?${new URLSearchParams({ q: query, page: String(number) })}`
  const rangeStart = (page - 1) * 50 + 1
  const inRoutine = packs.filter(pack => pack.assignmentId).length
  const showCount = !loadError && (query || matchCount > 50) && rangeStart <= matchCount

  return (
    <div className="gm gm-collection" data-granola="collection">
      <header>
        <p className="gm-eyebrow">Coleção{!loadError && ` · ${wordCount(totalCards)}`}</p>
        <Display>Minha <em>coleção.</em></Display>
        <p className="gm-sub">As palavras que você guardou, em grupos. Busque em inglês ou em português e pratique cada grupo quando quiser.</p>
        <div className="gm-actions">
          <Link className="g-pill" href="/add">Adicionar palavra<Plus size={18} aria-hidden="true" /></Link>
          <button
            type="button"
            ref={trigger}
            className="gm-link"
            aria-expanded={tools}
            aria-controls="collection-tools"
            onPointerEnter={() => { void loadTools().catch(() => {}) }}
            onPointerDown={() => { void loadTools().catch(() => {}) }}
            onClick={() => { reachTools.current = !tools; setTools(open => !open) }}
          >
            {tools ? (Tools ? 'Fechar ferramentas' : 'Abrindo ferramentas…') : 'Importar e organizar'}
          </button>
        </div>
        {toolsFailed && !tools && <p role="alert" className="gm-note">As ferramentas não abriram. Confira sua conexão e toque de novo.</p>}
      </header>
      <AccountAreaNav activeArea="library" />

      {!loadError && !query && words.length > 0 && (
        <section className="k-scene k-scene--split" data-tone="sand" data-own-motion aria-labelledby="peek-title">
          <div>
            <h2 id="peek-title" className="k-scene-title">Ainda lembra destas?</h2>
            <p className="k-scene-note">Um punhado das suas palavras. Vire o cartão para conferir.</p>
          </div>
          <SwipeDeck
            label="Palavras da sua coleção"
            nextLabel="Outra"
            cards={words.slice(0, 6).map(word => ({
              id: word.id,
              front: <><span className="k-card-top"><span className="k-word-pack">{packs.find(pack => pack.id === word.packId)?.name ?? 'Sua coleção'}</span></span><p className="k-card-title" lang="en">{word.en}</p></>,
              back: <><p className="k-card-copy" lang="en">{word.en}</p><p className="k-card-title">{word.pt}</p></>,
            }))}
          />
        </section>
      )}

      {!loadError && (
        <dl className="gm-stats" aria-label="Resumo da coleção">
          {[
            { label: 'Palavras', value: totalCards },
            { label: packs.length === 1 ? 'Grupo' : 'Grupos', value: packs.length },
            { label: 'Na rotina', value: inRoutine },
          ].map(({ label, value }) => (
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      )}

      <Unfold as="section" open={tools && Tools !== null} className="gm-tools" id="collection-tools" aria-label="Importar e organizar">
        {Tools && <Tools packs={packs} creationOpen={creationOpen} onOpenCreate={() => setCreationOpen(true)} onCloseCreate={() => { setCreationOpen(false); trigger.current?.focus() }} />}
      </Unfold>

      <section className="gm-results" aria-labelledby="collection-results-title">
        <div className="gm-section-head">
          <h2 id="collection-results-title">{query ? 'Resultados da busca' : 'Grupos de palavras'}</h2>
          <span className="gm-results-meta">
            {showCount && <span className="gm-head-meta">
              {rangeStart === 1 && matchCount <= 50 ? wordCount(matchCount) : `${rangeStart}–${Math.min(page * 50, matchCount)} de ${wordCount(matchCount)}`}
            </span>}
            {query && <Link className="gm-link" href="/library">Limpar busca</Link>}
          </span>
        </div>

        <form className="gm-search gm-search--submit" action="/library" role="search" aria-label="Buscar na coleção">
          <Search size={18} aria-hidden="true" />
          <label className="sr-only" htmlFor="collection-query">Buscar palavra</label>
          <input key={query} id="collection-query" name="q" type="search" defaultValue={query} placeholder="Buscar em inglês ou português" maxLength={100} />
          <button type="submit">Buscar</button>
        </form>

        {loadError ? (
          <p role="alert" className="gm-alert">Não foi possível carregar sua coleção.<button type="button" onClick={() => window.location.reload()}>Tentar novamente</button></p>
        ) : filtered.length ? (
          <div className="gm-groups">
            {filtered.map(pack => (
              <details key={pack.id} open={query ? true : undefined} className="gm-fold collection-group">
                <summary>
                  <span className="gm-group-name">{pack.name}</span>
                  <span className="gm-head-meta">{query ? `${wordCount(pack.words.length)} aqui` : wordCount(pack.cardCount)}</span>
                </summary>
                {pack.words.length > 0
                  ? <ul className="gm-words">
                      {pack.words.map(word => (
                        <li key={word.id} className="gm-word collection-word"><strong lang="en">{word.en}</strong><span>{word.pt}</span></li>
                      ))}
                    </ul>
                  : <p>Nenhuma palavra neste grupo.</p>}
                <div className="gm-inline-links">
                  {pack.assignmentId && <Link className="gm-link" href={`/play/${pack.assignmentId}`}>Praticar este grupo <ArrowRight size={15} aria-hidden="true" /></Link>}
                  <Link className="gm-link" href="/add">Adicionar palavra aqui</Link>
                </div>
              </details>
            ))}
          </div>
        ) : (
          <div className="gm-empty">
            <h3 className="gm-h2">{query ? <>Nenhuma palavra <em>encontrada.</em></> : <>Sua primeira palavra <em>começa aqui.</em></>}</h3>
            {query
              ? <p className="gm-note">Tente outra grafia, ou busque pelo sentido em português.</p>
              : <div className="gm-actions"><Link className="g-pill" href="/add">Adicionar palavra<Plus size={18} aria-hidden="true" /></Link></div>}
          </div>
        )}

        {(page > 1 || page * 50 < matchCount) && <nav className="gm-pager" aria-label="Páginas da coleção">
          {page > 1 && <Link className="gm-link" href={pageLink(page - 1)}>Anterior</Link>}
          <span>Página {page}</span>
          {page * 50 < matchCount && <Link className="gm-link" href={pageLink(page + 1)}>Próxima <ArrowRight size={15} aria-hidden="true" /></Link>}
        </nav>}
      </section>
    </div>
  )
}
