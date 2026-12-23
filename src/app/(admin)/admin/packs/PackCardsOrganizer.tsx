'use client'

import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Mic, Pencil, Search, Trash2, VolumeX } from 'lucide-react'
import AudioButton from '@/components/ui/AudioButton'
import Unfold from '@/components/motion/Unfold'
import { usePublishedAudio } from '@/lib/usePublishedAudio'
import { hasCardAudio } from '@/lib/staticAudio'
import { formatAcceptedTranslations } from '@/features/cards/lib/cardTranslations'
import type { Card } from '@/types/database.types'

const CARDS_PER_FOLDER = 20

function CardRecording({ url, text }: { url?: string | null; text: string }) {
  const premium = usePublishedAudio(text)
  if (url || premium.url) return <AudioButton url={url} fallbackText={text} variant="tile" />
  if (premium.loading) return null
  return <span className="ka-mute" role="img" aria-label="Sem áudio" title="Sem áudio"><VolumeX size={17} strokeWidth={1.7} aria-hidden="true" /></span>
}

type CardEditForm = {
  en: string
  pt: string
  acceptedTranslations: string
}

type PackCardFolder = {
  id: string
  rangeLabel: string
  cards: Card[]
}

type PackCardsOrganizerProps = {
  cards: Card[]
  editingCardId: string | null
  /** A save is on its way: the edit form waits for it. */
  saving?: boolean
  editForm: CardEditForm
  onEditFormChange: (form: CardEditForm) => void
  onStartEdit: (card: Card) => void
  onCancelEdit: () => void
  onSaveEdit: (cardId: string) => void
  onRegenerateTts: (cardId: string, phrase: string) => void
  onDelete: (card: Card) => void
}

function sortCards(cards: Card[]) {
  return [...cards].sort((a, b) => (a.order_index || 0) - (b.order_index || 0))
}

function buildFolders(cards: Card[]): PackCardFolder[] {
  const sorted = sortCards(cards)
  const folders: PackCardFolder[] = []

  for (let index = 0; index < sorted.length; index += CARDS_PER_FOLDER) {
    const chunk = sorted.slice(index, index + CARDS_PER_FOLDER)
    const start = index + 1
    const end = index + chunk.length

    folders.push({
      id: `folder-${start}`,
      rangeLabel: start === end ? `${start}` : `${start} a ${end}`,
      cards: chunk,
    })
  }

  return folders
}

function matchesSearch(card: Card, query: string) {
  const normalized = query.trim().toLowerCase()
  if (!normalized) return true

  const english = (card.english_phrase || card.en || '').toLowerCase()
  const portuguese = (card.portuguese_translation || card.pt || '').toLowerCase()
  const synonyms = formatAcceptedTranslations(card.accepted_translations).toLowerCase()

  return (
    english.includes(normalized) ||
    portuguese.includes(normalized) ||
    synonyms.includes(normalized)
  )
}

export default function PackCardsOrganizer({
  cards,
  editingCardId,
  saving = false,
  editForm,
  onEditFormChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onRegenerateTts,
  onDelete,
}: PackCardsOrganizerProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({})

  const sortedCards = useMemo(() => sortCards(cards), [cards])
  const folders = useMemo(() => buildFolders(sortedCards), [sortedCards])

  const filteredFolders = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase()
    if (!normalized) return folders

    return folders
      .map((folder) => ({
        ...folder,
        cards: folder.cards.filter((card) => matchesSearch(card, normalized)),
      }))
      .filter((folder) => folder.cards.length > 0)
  }, [folders, searchQuery])

  const isSearching = searchQuery.trim().length > 0
  const visibleCardCount = filteredFolders.reduce((sum, folder) => sum + folder.cards.length, 0)
  const missingAudioCount = sortedCards.filter((card) => !hasCardAudio(card)).length

  useEffect(() => {
    if (folders.length === 0) {
      setExpandedFolders({})
      return
    }

    setExpandedFolders((current) => {
      const next = { ...current }
      let changed = false

      for (const folder of folders) {
        if (next[folder.id] === undefined) {
          next[folder.id] = folder.id === folders[folders.length - 1].id
          changed = true
        }
      }

      for (const folderId of Object.keys(next)) {
        if (!folders.some((folder) => folder.id === folderId)) {
          delete next[folderId]
          changed = true
        }
      }

      return changed ? next : current
    })
  }, [folders])

  useEffect(() => {
    if (!editingCardId) return

    const folder = folders.find((item) => item.cards.some((card) => card.id === editingCardId))
    if (!folder) return

    setExpandedFolders((current) =>
      current[folder.id]
        ? current
        : {
            ...current,
            [folder.id]: true,
          }
    )
  }, [editingCardId, folders])

  const toggleFolder = (folderId: string) => {
    setExpandedFolders((current) => ({
      ...current,
      [folderId]: !current[folderId],
    }))
  }

  const expandAll = () => {
    setExpandedFolders(
      Object.fromEntries(filteredFolders.map((folder) => [folder.id, true]))
    )
  }

  const collapseAll = () => {
    setExpandedFolders(
      Object.fromEntries(filteredFolders.map((folder) => [folder.id, false]))
    )
  }

  const allOpen = filteredFolders.length > 0 && filteredFolders.every((folder) => expandedFolders[folder.id])

  const renderCardRow = (card: Card) => {
    const english = card.english_phrase || card.en || ''
    const portuguese = card.portuguese_translation || card.pt || ''

    if (editingCardId === card.id) {
      return (
        <li key={card.id} className="ka-phrase ka-phrase--edit">
          <form className="ka-form" onSubmit={(event) => { event.preventDefault(); onSaveEdit(card.id) }}>
            <div className="ka-pair">
              <label className="ka-field">
                <span className="gm-label">Em inglês</span>
                <input lang="en" value={editForm.en} onChange={(event) => onEditFormChange({ ...editForm, en: event.target.value })} className="gm-field" />
              </label>
              <label className="ka-field">
                <span className="gm-label">Tradução</span>
                <input value={editForm.pt} onChange={(event) => onEditFormChange({ ...editForm, pt: event.target.value })} className="gm-field" />
              </label>
            </div>
            <label className="ka-field">
              <span className="gm-label">Outras traduções aceitas</span>
              <input
                value={editForm.acceptedTranslations}
                onChange={(event) => onEditFormChange({ ...editForm, acceptedTranslations: event.target.value })}
                placeholder="Separadas por ;"
                className="gm-field"
              />
            </label>
            <div className="gm-actions">
              <button type="submit" disabled={saving} className="g-pill g-pill--small" aria-label="Salvar card">{saving ? 'Salvando…' : 'Salvar'}</button>
              <button type="button" onClick={onCancelEdit} className="gm-link" aria-label="Cancelar edição do card">Cancelar</button>
            </div>
          </form>
        </li>
      )
    }

    return (
      <li key={card.id} className="ka-phrase">
        <span className="ka-phrase-voice"><CardRecording url={card.audio_url} text={english} /></span>
        <div className="ka-phrase-copy">
          <p lang="en">{english}</p>
          <p>{portuguese}</p>
        </div>
        <div className="ka-phrase-actions">
          <button type="button" onClick={() => onRegenerateTts(card.id, english)} className="ka-icon" title="Refazer voz" aria-label={`Refazer voz do card ${english}`}>
            <Mic size={17} strokeWidth={1.7} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => onStartEdit(card)} className="ka-icon" title="Editar" aria-label={`Editar card ${english}`}>
            <Pencil size={17} strokeWidth={1.7} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => onDelete(card)} className="ka-icon ka-icon--danger" title="Excluir" aria-label={`Excluir card ${english}`}>
            <Trash2 size={17} strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>
      </li>
    )
  }

  return (
    <section className="ka-phrases" aria-labelledby="pack-cards-title">
      <h3 id="pack-cards-title" className="k-title k-title--sm">As <em>frases.</em></h3>
      <p className="k-line" aria-live="polite">{isSearching
        ? `${visibleCardCount} ${visibleCardCount === 1 ? 'frase encontrada' : 'frases encontradas'}.`
        : sortedCards.length === 0
          ? 'Este pack ainda não tem nenhuma. A primeira entra pelo formulário acima.'
          : `${sortedCards.length} ${sortedCards.length === 1 ? 'frase' : 'frases'}, ${missingAudioCount > 0 ? `${missingAudioCount} sem áudio` : 'todas com áudio'}.`}</p>

      {sortedCards.length > 0 && (
        <div className="ka-toolbar">
          <label className="ka-search">
            <Search size={18} strokeWidth={1.75} aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar frase ou tradução"
              aria-label="Buscar frase ou tradução"
            />
          </label>
          {!isSearching && filteredFolders.length > 1 && (
            <button type="button" onClick={allOpen ? collapseAll : expandAll} className="gm-link">{allOpen ? 'Fechar todas' : 'Abrir todas'}</button>
          )}
        </div>
      )}

      {sortedCards.length === 0 ? null : visibleCardCount === 0 ? (
        <div className="gm-empty">
          <h4 className="gm-h2">Nenhuma frase <em>assim.</em></h4>
          <p className="gm-note">Tente outra palavra, em inglês ou em português.</p>
        </div>
      ) : isSearching || folders.length === 1 ? (
        <ul className="ka-phrase-list">{filteredFolders.flatMap((folder) => folder.cards.map(renderCardRow))}</ul>
      ) : (
        <div className="ka-folders">
          {filteredFolders.map((folder) => {
            const isExpanded = expandedFolders[folder.id] ?? false
            const folderMissingAudio = folder.cards.filter((card) => !hasCardAudio(card)).length

            return (
              <section key={folder.id} className="ka-folder" data-open={isExpanded || undefined}>
                <div className="ka-folder-head">
                  <button type="button" onClick={() => toggleFolder(folder.id)} className="ka-folder-toggle ka-folder-toggle--plain" aria-expanded={isExpanded}>
                    <span>
                      <strong>Frases {folder.rangeLabel}</strong>
                      {folderMissingAudio > 0 && <small>{folderMissingAudio} sem áudio</small>}
                    </span>
                    <ChevronDown className="ka-chevron" size={18} aria-hidden="true" />
                  </button>
                </div>
                <Unfold as="ul" open={isExpanded} className="ka-phrase-list ka-folder-body">{() => folder.cards.map(renderCardRow)}</Unfold>
              </section>
            )
          })}
        </div>
      )}
    </section>
  )
}
