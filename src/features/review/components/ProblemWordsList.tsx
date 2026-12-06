'use client'

import { useDeferredValue, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Search } from 'lucide-react'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import { getProblemWordSeverity, type ProblemWordSeverity } from '@/features/review/lib/problemWordsUi'

export type ProblemWord = {
  id: string
  en: string
  pt: string
  count: number
  lastSeen: string
  lastSeenLabel: string
}

const severityTone: Record<ProblemWordSeverity, string> = { CRÍTICO: 'critical', MÉDIO: 'medium', LEVE: 'light' }
const severityLabel: Record<ProblemWordSeverity, string> = { CRÍTICO: 'Crítico', MÉDIO: 'Médio', LEVE: 'Leve' }

interface ProblemWordsListProps {
  words: ProblemWord[]
}

export default function ProblemWordsList({ words }: ProblemWordsListProps) {
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)

  const filteredWords = useMemo(() => {
    const normalized = deferredQuery.trim().toLowerCase()
    if (!normalized) return words

    return words.filter(
      (word) =>
        word.en.toLowerCase().includes(normalized) ||
        word.pt.toLowerCase().includes(normalized)
    )
  }, [deferredQuery, words])

  if (words.length === 0) {
    return (
      <div className="gm-empty">
        <h3 className="gm-h2">Nenhuma dificuldade <em>registrada.</em></h3>
        <p className="gm-note">Quando você errar cards nas sessões, eles aparecerão aqui para revisão focada.</p>
        <div className="gm-actions">
          <Link href="/review" transitionTypes={navForwardTransitionTypes} className="g-pill g-pill--ghost g-pill--small">
            Ir para revisão
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="gm-problem-list">
      <label className="gm-search gm-problem-search">
        <Search size={17} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar em inglês ou português"
          aria-label="Buscar palavras críticas"
        />
      </label>

      {filteredWords.length === 0 ? (
        <div className="gm-empty">
          <h3 className="gm-h2">Nenhum <em>resultado.</em></h3>
          <p className="gm-note">{`Nenhum resultado para "${deferredQuery.trim()}".`}</p>
        </div>
      ) : (
        <ol className="gm-rows gm-problem-rows">
          {filteredWords.map((word) => {
            const severity = getProblemWordSeverity(word.count)

            return (
              <li key={word.id} className="gm-row" data-severity={severityTone[severity]}>
                <span
                  className="gm-row-count"
                  aria-label={`${word.count} ${word.count === 1 ? 'erro registrado' : 'erros registrados'}`}
                >
                  {word.count}<small>×</small>
                </span>
                <span className="gm-row-copy">
                  <span lang="en" className="gm-row-title">{word.en}</span>
                  <span className="gm-row-meta">{word.pt}</span>
                  <span className="gm-row-meta gm-problem-meta">
                    <span className="gm-severity">{severityLabel[severity]}</span>
                    Último erro {word.lastSeenLabel}
                  </span>
                </span>
                <Link
                  href={`/review?source=problem&cards=${word.id}`}
                  transitionTypes={navForwardTransitionTypes}
                  className="gm-row-action gm-row-cover"
                >
                  Praticar
                  <ArrowRight className="gm-row-arrow" size={16} aria-hidden />
                </Link>
              </li>
            )
          })}
        </ol>
      )}

      <p role="status" className="gm-note gm-problem-count">
        {filteredWords.length} de {words.length} {words.length === 1 ? 'termo' : 'termos'} dos últimos 30 dias.
      </p>
    </div>
  )
}
