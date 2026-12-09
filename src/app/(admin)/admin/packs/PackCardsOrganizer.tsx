'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  ChevronDown,
  Edit2,
  Folder,
  FolderOpen,
  Mic,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import AudioButton from '@/components/ui/AudioButton'
import { usePublishedAudio } from '@/lib/usePublishedAudio'
import { formatAcceptedTranslations } from '@/features/cards/lib/cardTranslations'
import { fieldClass } from '@/features/admin/lib/adminPacksUi'
import type { Card } from '@/types/database.types'

const CARDS_PER_FOLDER = 20

function CardRecording({ url, text }: { url?: string | null; text: string }) {
  const premium = usePublishedAudio(text)
  if (url || premium.url) return <AudioButton url={url} fallbackText={text} className="gc-card-audio" variant="tile" />
  if (premium.loading) return null
  return <span className="gc-card-noaudio">Sem áudio</span>
}

type CardEditForm = {
  en: string
  pt: string
  acceptedTranslations: string
}

type PackCardFolder = {
  id: string
  label: string
  rangeLabel: string
  startIndex: number
  cards: Card[]
}

type PackCardsOrganizerProps = {
  cards: Card[]
  editingCardId: string | null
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
      label: `Pasta ${Math.floor(index / CARDS_PER_FOLDER) + 1}`,
      rangeLabel: `${start}–${end}`,
      startIndex: index,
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
  const missingAudioCount = sortedCards.filter((card) => !card.audio_url).length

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

  const renderCardRow = (card: Card, index: number) => {
    const isEditing = editingCardId === card.id
    const english = card.english_phrase || card.en || ''
    const portuguese = card.portuguese_translation || card.pt || ''
    const number = (index + 1).toString().padStart(2, '0')

    if (isEditing) {
      return (
        <div key={card.id} className="gc-card-row gc-card-edit">
          <span className="gc-card-num" aria-hidden="true">{number}</span>
          <div className="gc-card-edit-fields">
            <label className="gc-card-edit-field">
              <span>Inglês</span>
              <input
                value={editForm.en}
                onChange={(event) => onEditFormChange({ ...editForm, en: event.target.value })}
                className={fieldClass}
              />
            </label>
            <label className="gc-card-edit-field">
              <span>Tradução</span>
              <input
                value={editForm.pt}
                onChange={(event) => onEditFormChange({ ...editForm, pt: event.target.value })}
                className={fieldClass}
              />
            </label>
            <label className="gc-card-edit-field">
              <span>Outras traduções aceitas</span>
              <input
                value={editForm.acceptedTranslations}
                onChange={(event) =>
                  onEditFormChange({ ...editForm, acceptedTranslations: event.target.value })
                }
                placeholder="separadas por ;"
                className={fieldClass}
              />
            </label>
            <div className="gc-card-edit-actions">
              <button type="button" onClick={() => onSaveEdit(card.id)} className="g-pill g-pill--small" aria-label="Salvar card">
                <Save size={15} aria-hidden="true" /> Salvar
              </button>
              <button type="button" onClick={onCancelEdit} className="g-pill g-pill--ghost g-pill--small" aria-label="Cancelar edição do card">
                <X size={15} aria-hidden="true" /> Cancelar
              </button>
            </div>
          </div>
        </div>
      )
    }

    return (
      <div key={card.id} className="gc-card-row">
        <span className="gc-card-num" aria-hidden="true">{number}</span>
        <div className="gc-card-copy">
          <p className="gc-card-en">
            <span>{english}</span>
            <CardRecording url={card.audio_url} text={english} />
          </p>
          <p className="gc-card-pt">{portuguese}</p>
        </div>
        <div className="gc-card-actions">
          <button
            type="button"
            onClick={() => onRegenerateTts(card.id, english)}
            className="gc-card-icon"
            title="Refazer voz"
            aria-label={`Refazer voz do card ${english}`}
          >
            <Mic size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onStartEdit(card)}
            className="gc-card-icon"
            aria-label={`Editar card ${english}`}
          >
            <Edit2 size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(card)}
            className="gc-card-icon gc-card-icon--danger"
            aria-label={`Excluir card ${english}`}
          >
            <Trash2 size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>
      </div>
    )
  }

  return (
    <section className="gc-cards" aria-labelledby="pack-cards-title">
      <div className="gc-cards-head">
        <div>
          <h3 id="pack-cards-title" className="gc-assign-title">Frases do pack</h3>
          <p className="gc-cards-meta">
            {sortedCards.length} {sortedCards.length === 1 ? 'frase' : 'frases'} em pastas de {CARDS_PER_FOLDER}
            {missingAudioCount > 0 && <> · <strong>{missingAudioCount} sem áudio</strong></>}
          </p>
        </div>

        <div className="gc-cards-tools">
          <label className="gc-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar frase ou tradução"
              aria-label="Buscar frase ou tradução"
            />
          </label>
          {!isSearching && filteredFolders.length > 1 && (
            <div className="gc-assign-quick" role="group" aria-label="Pastas">
              <button type="button" onClick={expandAll}>Abrir todas</button>
              <button type="button" onClick={collapseAll}>Fechar todas</button>
            </div>
          )}
        </div>
      </div>

      {sortedCards.length === 0 ? (
        <div className="gm-empty gc-tool-empty">
          <p>Este pack ainda não tem frases.<span>Use o formulário acima para adicionar a primeira.</span></p>
        </div>
      ) : visibleCardCount === 0 ? (
        <div className="gm-empty gc-tool-empty">
          <p>Nenhuma frase encontrada.<span>Tente outra palavra, em inglês ou em português.</span></p>
        </div>
      ) : isSearching ? (
        <div className="gc-folder" data-open="">
          <div className="gc-folder-toggle gc-folder-toggle--static">
            <span className="gc-folder-icon" aria-hidden="true"><Search size={16} /></span>
            <span className="gc-folder-copy">
              <strong>Resultados da busca</strong>
              <small>{visibleCardCount} {visibleCardCount === 1 ? 'frase encontrada' : 'frases encontradas'}</small>
            </span>
          </div>
          <div className="gc-folder-list">
            {filteredFolders.flatMap((folder) =>
              folder.cards.map((card) => {
                const globalIndex = sortedCards.findIndex((item) => item.id === card.id)
                return renderCardRow(card, globalIndex)
              })
            )}
          </div>
        </div>
      ) : (
        <div className="gc-folders">
          {filteredFolders.map((folder) => {
            const isExpanded = expandedFolders[folder.id] ?? false
            const folderMissingAudio = folder.cards.filter((card) => !card.audio_url).length
            const FolderIcon = isExpanded ? FolderOpen : Folder

            return (
              <div key={folder.id} className="gc-folder" data-open={isExpanded ? '' : undefined}>
                <button
                  type="button"
                  onClick={() => toggleFolder(folder.id)}
                  className="gc-folder-toggle"
                  aria-expanded={isExpanded}
                >
                  <span className="gc-folder-icon" aria-hidden="true"><FolderIcon size={16} strokeWidth={1.6} /></span>
                  <span className="gc-folder-copy">
                    <strong>{folder.label} <em>· {folder.rangeLabel}</em></strong>
                    <small>
                      {folder.cards.length} {folder.cards.length === 1 ? 'frase' : 'frases'}
                      {folderMissingAudio > 0 && <> · {folderMissingAudio} sem áudio</>}
                    </small>
                  </span>
                  <ChevronDown className="gc-folder-chevron" size={18} aria-hidden="true" />
                </button>

                {isExpanded && (
                  <div className="gc-folder-list">
                    {folder.cards.map((card) => {
                      const globalIndex = sortedCards.findIndex((item) => item.id === card.id)
                      return renderCardRow(card, globalIndex)
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
