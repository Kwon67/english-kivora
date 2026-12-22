'use client'

import { feedback } from '@/lib/feedback'
import { useMemo, useRef, useState } from 'react'
import { Check, Puzzle } from 'lucide-react'
import { shuffleArrayDeterministic } from '@/lib/utils'
import type { Card } from '@/types/database.types'
import AudioButton from '@/components/ui/AudioButton'
import './exercise.css'

export type MatchingWrongAttempt = {
  english: string
  portuguese: string
}

interface MatchingGameProps {
  cards: Card[]
  onCorrect: () => void
  onWrong: (attempt?: MatchingWrongAttempt) => void
  onFinish: () => void
  layout?: 'default' | 'compact'
  celebration?: boolean
}

interface MatchItem {
  id: string
  text: string
  type: 'en' | 'pt'
  audio_url?: string | null
}

export default function MatchingGame({
  cards,
  onCorrect,
  onWrong,
  onFinish,
  layout = 'default',
  celebration = true,
}: MatchingGameProps) {
  const isCompact = layout === 'compact'
  const gameCards = useMemo(
    () => shuffleArrayDeterministic(cards, cards.map((card) => card.id).join('|')).slice(0, 15),
    [cards]
  )
  const [selected, setSelected] = useState<MatchItem | null>(null)
  const [matchedIds, setMatchedIds] = useState<Set<string>>(new Set())
  const [errorIds, setErrorIds] = useState<Set<string>>(new Set())

  const items = useMemo(() => {
    const englishItems: MatchItem[] = gameCards.map((card) => ({
      id: card.id,
      text: card.english_phrase || card.en || '',
      type: 'en',
      audio_url: card.audio_url,
    }))
    const portugueseItems: MatchItem[] = gameCards.map((card) => ({
      id: card.id,
      text: card.portuguese_translation || card.pt || '',
      type: 'pt',
    }))

    return shuffleArrayDeterministic(
      [...englishItems, ...portugueseItems],
      `${gameCards.map((card) => card.id).join('|')}:items`
    )
  }, [gameCards])

  const board = useRef<HTMLDivElement>(null)
  const tile = (item: MatchItem) => board.current?.children[items.indexOf(item)]

  function handleSelect(item: MatchItem) {
    if (matchedIds.has(item.id) || errorIds.size > 0) return

    if (selected && selected.type === item.type && selected.id === item.id) {
      setSelected(null)
      return
    }

    if (!selected) {
      setSelected(item)
      return
    }

    if (selected.type === item.type) {
      setSelected(item)
      return
    }

    // Dois cartões podem ter a mesma frase de um dos lados: qualquer um dos pares está certo.
    const sameText = (one: MatchItem, id: string) => items.some((other) => other.id === id && other.type === one.type && !matchedIds.has(id) && other.text.trim().toLowerCase() === one.text.trim().toLowerCase())
    const pairId = selected.id === item.id || sameText(item, selected.id) ? selected.id : sameText(selected, item.id) ? item.id : null

    if (pairId) {
      const nextMatched = new Set(matchedIds)
      nextMatched.add(pairId)
      setMatchedIds(nextMatched)
      setSelected(null)
      if (celebration) feedback.success(tile(item), { hold: 0.9, size: 0.8, inset: 34 })
      onCorrect()

      if (nextMatched.size === gameCards.length) {
        setTimeout(onFinish, 1000)
      }
    } else {
      const nextError = new Set([selected.id, item.id])
      setErrorIds(nextError)
      if (celebration) feedback.error(tile(item), { hold: 0.9, size: 0.8, inset: 34 })
      const english =
        selected.type === 'en'
          ? selected.text
          : item.type === 'en'
            ? item.text
            : ''
      const portuguese =
        selected.type === 'pt'
          ? selected.text
          : item.type === 'pt'
            ? item.text
            : ''
      onWrong(
        english && portuguese
          ? { english, portuguese }
          : undefined
      )
      setTimeout(() => {
        setErrorIds(new Set())
        setSelected(null)
      }, 800)
    }
  }

  return (
    <div className={`kx ${isCompact ? 'kx--compact' : 'kx--wide'}`}>
      <div className="kx-top">
        <p className="kx-instruction"><Puzzle aria-hidden="true" />Combine os pares</p>
        <p className="kx-count" role="status" aria-label={`${matchedIds.size} de ${gameCards.length} pares encontrados`}>{matchedIds.size} / {gameCards.length}</p>
      </div>
      <h2 className={`kx-prompt${isCompact ? ' kx-prompt--long' : ''}`}>Cada frase com o seu sentido.</h2>
      <div ref={board} className="kx-pairs">
        {items.map((item) => {
          const isMatched = matchedIds.has(item.id)
          const isSelected = selected?.id === item.id && selected?.type === item.type
          const state = isMatched ? 'matched' : errorIds.has(item.id) ? 'error' : isSelected ? 'selected' : undefined
          return (
            <div
              key={`${item.id}-${item.type}`}
              role="button"
              tabIndex={isMatched ? -1 : 0}
              aria-disabled={isMatched}
              aria-pressed={isSelected}
              data-match-state={state}
              onClick={() => handleSelect(item)}
              onKeyDown={(event) => {
                if (isMatched) return
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  handleSelect(item)
                }
              }}
              data-testid="matching-item"
              className="kx-pair"
            >
              <div className="kx-pair-top">
                <span>{item.type === 'en' ? 'EN' : 'PT'}</span>
                {isMatched ? <Check aria-hidden="true" /> : item.type === 'en' && (item.audio_url || item.text) ? <AudioButton url={item.audio_url} fallbackText={item.text} variant="tile" /> : null}
              </div>
              <p lang={item.type === 'en' ? 'en' : 'pt-BR'}>{item.text}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
