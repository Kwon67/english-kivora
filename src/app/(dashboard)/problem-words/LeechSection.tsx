import { WorkspaceList } from '@/components/ui/WorkspacePagination'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import { LEECH_LAPSES_THRESHOLD } from '@/features/review/lib/leech'
import type { LeechCard } from '@/features/review/lib/leechCards'

/**
 * As frases que saíram da fila automática.
 *
 * Sem esta seção elas seriam um buraco negro: parariam de aparecer na revisão sem que ninguém
 * soubesse por quê. Aqui a pessoa vê quais são, quantas vezes esqueceu cada uma, e pode revisá-las
 * de propósito — repetir do mesmo jeito é o que já não funcionou.
 */
export default function LeechSection({ cards }: { cards: LeechCard[] }) {
  if (cards.length === 0) return null

  return (
    <section className="gm-leech" aria-labelledby="leech-titulo">
      <h2 id="leech-titulo" className="gm-h2">Frases fora da <em>fila automática.</em></h2>
      <p className="gm-note">
        Você esqueceu cada frase pelo menos {LEECH_LAPSES_THRESHOLD} vezes depois de aprendê-la.
        Tente ouvir, escrever ou dividir a frase em partes menores antes de revisar.
      </p>

      <WorkspaceList as="ol" pageSize={4} className="gm-rows gm-problem-rows">
        {cards.map((card) => (
          <li key={card.cardId} className="gm-row">
            <span className="gm-row-count" aria-label={`${card.lapses} ${card.lapses === 1 ? 'erro' : 'erros'}`}>
              {card.lapses}<small>×</small>
            </span>
            <span className="gm-row-copy">
              <span lang="en" className="gm-row-title">{card.en}</span>
              <span className="gm-row-meta">{card.pt}</span>
            </span>
            <Link
              href={`/review?source=problem&cards=${card.cardId}`}
              transitionTypes={navForwardTransitionTypes}
              prefetch={false}
              className="gm-row-action gm-row-cover"
            >
              Revisar esta
              <ArrowRight className="gm-row-arrow" size={16} aria-hidden />
            </Link>
          </li>
        ))}
      </WorkspaceList>
    </section>
  )
}
