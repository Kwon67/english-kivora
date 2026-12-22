'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import { ArrowRight, ChevronDown, Folder, FolderInput, FolderOpen, Loader2, Pencil, Search, X } from 'lucide-react'
import { setPacksFolderAction } from '@/app/actions'
import { groupPacksByFolder, MISC_PACK_FOLDER_LABEL } from '@/features/cards/lib/packFolders'
import TopicMark from '@/components/ui/TopicMark'
import { topicIcon } from '@/lib/topicIcon'
import { notify } from '@/lib/toast'
import type { Card, Pack } from '@/types/database.types'

type PackWithCards = Pack & { cards: Card[] }

type PackFolder = {
  id: string
  label: string
  packs: PackWithCards[]
  totalCards: number
}

const LEVEL_NAMES: Record<string, string> = {
  A1: 'Iniciante', A2: 'Básico', B1: 'Intermediário', B2: 'Intermediário superior', C1: 'Avançado', C2: 'Proficiente',
}
const LEVELS = Object.keys(LEVEL_NAMES)

/** The packs the site writes for a student come with a technical folder name. */
const folderTitle = (label: string) => label === 'personalized' ? 'Personalizados' : label
const countOf = (count: number, one: string, many: string) => `${count.toLocaleString('pt-BR')} ${count === 1 ? one : many}`

/** A folder reads from A1 to C2; packs without a level come last. */
function byLevel(packs: PackWithCards[]) {
  return [...LEVELS, ''].map((level) => ({
    level,
    packs: packs.filter((pack) => level ? pack.level === level : !LEVELS.includes(pack.level || '')),
  })).filter((group) => group.packs.length > 0)
}

function folderNameToStorage(label: string) {
  return label.trim() === MISC_PACK_FOLDER_LABEL ? null : label.trim()
}

function buildPackFolders(packs: PackWithCards[]): PackFolder[] {
  return groupPacksByFolder(packs).map((folder) => ({
    ...folder,
    totalCards: folder.packs.reduce((sum, pack) => sum + (pack.cards?.length || 0), 0),
  }))
}

function matchesPackSearch(pack: PackWithCards, query: string) {
  const normalized = query.trim().toLowerCase()
  if (!normalized) return true

  return (
    pack.name.toLowerCase().includes(normalized) ||
    (pack.description || '').toLowerCase().includes(normalized) ||
    (pack.category || '').toLowerCase().includes(normalized)
  )
}

type PackLibraryOrganizerProps = {
  packs: PackWithCards[]
  selectedPackId: string | null
  onSelectPack: (packId: string) => void
  onRefresh: () => void
}

export default function PackLibraryOrganizer({
  packs,
  selectedPackId,
  onSelectPack,
  onRefresh,
}: PackLibraryOrganizerProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({})
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [newFolderPackId, setNewFolderPackId] = useState<string | null>(null)
  const [newFolderName, setNewFolderName] = useState('')
  const [isPending, startTransition] = useTransition()

  const folders = useMemo(() => buildPackFolders(packs), [packs])
  const folderLabels = useMemo(() => folders.map((folder) => folder.label), [folders])

  const filteredFolders = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase()
    if (!normalized) return folders

    return folders
      .map((folder) => ({
        ...folder,
        packs: folder.packs.filter((pack) => matchesPackSearch(pack, normalized)),
        totalCards: folder.packs
          .filter((pack) => matchesPackSearch(pack, normalized))
          .reduce((sum, pack) => sum + (pack.cards?.length || 0), 0),
      }))
      .filter((folder) => folder.packs.length > 0)
  }, [folders, searchQuery])

  const isSearching = searchQuery.trim().length > 0
  const visiblePackCount = filteredFolders.reduce((sum, folder) => sum + folder.packs.length, 0)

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
          next[folder.id] = folders.length === 1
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
    if (!selectedPackId) return

    const folder = folders.find((item) => item.packs.some((pack) => pack.id === selectedPackId))
    if (!folder) return

    setExpandedFolders((current) =>
      current[folder.id]
        ? current
        : {
            ...current,
            [folder.id]: true,
          }
    )
  }, [folders, selectedPackId])

  const toggleFolder = (folderId: string) => {
    setExpandedFolders((current) => ({
      ...current,
      [folderId]: !current[folderId],
    }))
  }

  const expandAll = () => {
    setExpandedFolders(Object.fromEntries(filteredFolders.map((folder) => [folder.id, true])))
  }

  const collapseAll = () => {
    setExpandedFolders(Object.fromEntries(filteredFolders.map((folder) => [folder.id, false])))
  }

  const persistFolderChange = (
    packIds: string[],
    folderName: string | null,
    successMessage: string
  ) => {
    startTransition(async () => {
      // A thrown error inside a transition would take the whole page down.
      const result = await setPacksFolderAction(packIds, folderName).catch(() => ({ error: 'Não foi possível salvar a pasta. Tente novamente.' }))
      if ('error' in result && result.error) {
        notify.error(result.error)
        return
      }

      notify.success(successMessage)
      setRenamingFolderId(null)
      setRenameValue('')
      setNewFolderPackId(null)
      setNewFolderName('')
      onRefresh()
    })
  }

  const closeNewFolder = () => {
    setNewFolderPackId(null)
    setNewFolderName('')
  }

  const startRenameFolder = (folder: PackFolder) => {
    setRenamingFolderId(folder.id)
    setRenameValue(folderTitle(folder.label))
  }

  const cancelRenameFolder = () => {
    setRenamingFolderId(null)
    setRenameValue('')
  }

  const saveRenameFolder = (folder: PackFolder) => {
    const nextName = renameValue.trim()
    if (!nextName) {
      notify.error('Digite um nome para a pasta.')
      return
    }

    if (nextName === folder.label || nextName === folderTitle(folder.label)) {
      cancelRenameFolder()
      return
    }

    if (folderLabels.some((label) => label.toLowerCase() === nextName.toLowerCase() && label !== folder.label)) {
      notify.error('Já existe uma pasta com esse nome.')
      return
    }

    persistFolderChange(
      folder.packs.map((pack) => pack.id),
      folderNameToStorage(nextName),
      `Pasta renomeada para "${nextName}".`
    )
  }

  const movePackToFolder = (packId: string, targetLabel: string) => {
    const normalizedTarget = targetLabel.trim()
    if (!normalizedTarget) return

    if (normalizedTarget === MISC_PACK_FOLDER_LABEL) {
      persistFolderChange([packId], null, 'Pack movido para Outros packs.')
      return
    }

    persistFolderChange([packId], normalizedTarget, `Pack movido para "${folderTitle(normalizedTarget)}".`)
  }

  const confirmNewFolderMove = () => {
    if (!newFolderPackId) return

    const nextName = newFolderName.trim()
    if (!nextName) {
      notify.error('Digite o nome da nova pasta.')
      return
    }

    if (folderLabels.some((label) => label.toLowerCase() === nextName.toLowerCase())) {
      notify.error('Já existe uma pasta com esse nome.')
      return
    }

    movePackToFolder(newFolderPackId, nextName)
  }

  const allOpen = filteredFolders.length > 0 && filteredFolders.every((folder) => expandedFolders[folder.id])

  const renderPackRow = (pack: PackWithCards, currentFolderLabel: string) => {
    const moveTargets = folderLabels.filter((label) => label !== currentFolderLabel)
    const meta = [
      isSearching ? pack.level : null,
      countOf(pack.cards?.length || 0, 'frase', 'frases'),
      pack.is_public ? null : 'privado',
    ].filter(Boolean).join(' · ')

    return (
      <li key={pack.id} className="gm-row ka-pack-row">
        <TopicMark icon={topicIcon(pack.name, pack.category)} />
        <span className="gm-row-copy">
          <button type="button" onClick={() => onSelectPack(pack.id)} className="gm-row-cover gm-row-title">{pack.name}</button>
          <span className="gm-row-meta">{meta}</span>
        </span>
        <span className="gm-row-end">
          <label className="ka-icon ka-move" title="Mover para outra pasta">
            <FolderInput size={18} strokeWidth={1.7} aria-hidden="true" />
            <select
              defaultValue=""
              disabled={isPending}
              onChange={(event) => {
                const value = event.target.value
                event.currentTarget.value = ''
                if (!value) return

                if (value === '__new__') {
                  setNewFolderPackId(pack.id)
                  setNewFolderName('')
                  return
                }

                if (value === '__misc__') {
                  movePackToFolder(pack.id, MISC_PACK_FOLDER_LABEL)
                  return
                }

                movePackToFolder(pack.id, value)
              }}
              aria-label={`Mover ${pack.name} para outra pasta`}
            >
              <option value="" disabled>Mover para…</option>
              {moveTargets.filter((label) => label !== MISC_PACK_FOLDER_LABEL).map((label) => <option key={label} value={label}>{folderTitle(label)}</option>)}
              {currentFolderLabel !== MISC_PACK_FOLDER_LABEL && <option value="__misc__">{MISC_PACK_FOLDER_LABEL}</option>}
              <option value="__new__">Nova pasta…</option>
            </select>
          </label>
          <ArrowRight size={16} className="gm-row-arrow" aria-hidden="true" />
        </span>
        {newFolderPackId === pack.id ? (
          <form className="ka-inline ka-reveal" onSubmit={(event) => { event.preventDefault(); confirmNewFolderMove() }}>
            <input
              value={newFolderName}
              onChange={(event) => setNewFolderName(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Escape') closeNewFolder() }}
              placeholder="Nome da pasta nova"
              aria-label="Nome da pasta nova"
              className="gm-field"
              disabled={isPending}
              autoFocus
            />
            <button type="submit" disabled={isPending} className="g-pill g-pill--small" aria-label="Criar pasta e mover pack">
              {isPending ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null}Mover
            </button>
            <button type="button" onClick={closeNewFolder} disabled={isPending} className="ka-icon" aria-label="Cancelar nova pasta"><X size={18} aria-hidden="true" /></button>
          </form>
        ) : null}
      </li>
    )
  }

  return (
    <section id="biblioteca" className="ka-library ka-anchor" aria-labelledby="library-title">
      <h2 id="library-title" className="k-title k-title--sm">A <em>biblioteca.</em></h2>
      <p className="k-line" aria-live="polite">{isSearching
        ? `${countOf(visiblePackCount, 'pack encontrado', 'packs encontrados')}.`
        : packs.length === 0 ? 'Cada pack entra aqui, dentro de uma pasta.' : `${countOf(packs.length, 'pack', 'packs')} em ${countOf(folders.length, 'pasta', 'pastas')}. Abra um para editar as frases dele.`}</p>

      {packs.length > 0 && (
        <div className="ka-toolbar">
          <label className="ka-search">
            <Search size={18} strokeWidth={1.75} aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              aria-label="Buscar pack, série ou categoria"
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar pack ou pasta"
            />
          </label>
          {!isSearching && filteredFolders.length > 1 && (
            <button type="button" onClick={allOpen ? collapseAll : expandAll} className="gm-link">{allOpen ? 'Fechar todas' : 'Abrir todas'}</button>
          )}
        </div>
      )}

      {packs.length === 0 ? (
        <div className="gm-empty">
          <h3 className="gm-h2">Nenhum pack <em>ainda.</em></h3>
          <p className="gm-note">Crie o primeiro na aba Criar pack ou traga frases prontas em Importar.</p>
        </div>
      ) : visiblePackCount === 0 ? (
        <div className="gm-empty">
          <h3 className="gm-h2">Nada com <em>esse nome.</em></h3>
          <p className="gm-note">Tente outra palavra do nome, da descrição ou da pasta.</p>
        </div>
      ) : isSearching ? (
        <ul className="gm-rows gm-rows--paper">
          {filteredFolders.flatMap((folder) => folder.packs.map((pack) => renderPackRow(pack, folder.label)))}
        </ul>
      ) : (
        <div className="ka-folders">
          {filteredFolders.map((folder) => {
            const isExpanded = expandedFolders[folder.id] ?? false
            const FolderIcon = isExpanded ? FolderOpen : Folder
            const groups = isExpanded ? byLevel(folder.packs) : []

            return (
              <section key={folder.id} className="ka-folder" data-open={isExpanded || undefined}>
                {renamingFolderId === folder.id ? (
                  <form className="ka-inline" onSubmit={(event) => { event.preventDefault(); saveRenameFolder(folder) }}>
                    <input
                      value={renameValue}
                      onChange={(event) => setRenameValue(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                          event.preventDefault()
                          cancelRenameFolder()
                        }
                      }}
                      className="gm-field"
                      aria-label="Nome da pasta"
                      autoFocus
                      disabled={isPending}
                    />
                    <button type="submit" disabled={isPending} className="g-pill g-pill--small" aria-label="Salvar nome da pasta">
                      {isPending ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null}Salvar
                    </button>
                    <button type="button" onClick={cancelRenameFolder} disabled={isPending} className="ka-icon" aria-label="Cancelar renomear pasta"><X size={18} aria-hidden="true" /></button>
                  </form>
                ) : (
                  <div className="ka-folder-head">
                    <button type="button" onClick={() => toggleFolder(folder.id)} className="ka-folder-toggle" aria-expanded={isExpanded}>
                      <FolderIcon size={22} strokeWidth={1.6} aria-hidden="true" />
                      <span>
                        <strong>{folderTitle(folder.label)}</strong>
                        <small>{countOf(folder.packs.length, 'pack', 'packs')} · {countOf(folder.totalCards, 'frase', 'frases')}</small>
                      </span>
                      <ChevronDown className="ka-chevron" size={18} aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => startRenameFolder(folder)} disabled={isPending} className="ka-icon" aria-label={`Renomear pasta ${folderTitle(folder.label)}`} title="Renomear pasta">
                      <Pencil size={17} strokeWidth={1.7} aria-hidden="true" />
                    </button>
                  </div>
                )}
                {isExpanded && (
                  <div className="ka-folder-body">
                    {groups.map((group) => (
                      <section key={group.level || 'none'} aria-label={group.level ? `Nível ${group.level}` : 'Sem nível'}>
                        <h3 className="ka-level-head">{group.level ? <><strong>{group.level}</strong> {LEVEL_NAMES[group.level]}</> : 'Sem nível'}</h3>
                        <ul className="ka-pack-rows">{group.packs.map((pack) => renderPackRow(pack, folder.label))}</ul>
                      </section>
                    ))}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}
    </section>
  )
}
