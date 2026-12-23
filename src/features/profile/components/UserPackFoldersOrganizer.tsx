'use client'

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Check, FolderPlus, Loader2, Pencil, X } from 'lucide-react'
import { setUserPacksFolderAction } from '@/app/profile-pack-actions'
import {
  groupUserPacksByFolder,
  USER_MISC_PACK_FOLDER_LABEL,
  userFolderNameToStorage,
} from '@/features/cards/lib/packFolders'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import { notify } from '@/lib/toast'
import gsap from 'gsap'
import Unfold from '@/components/motion/Unfold'
import type { UserPackSummary } from './UserPacksManager'

type UserPackFolder = {
  id: string
  label: string
  packs: UserPackSummary[]
}

type UserPackFoldersOrganizerProps = {
  packs: UserPackSummary[]
  extraFolders: string[]
  onExtraFoldersChange: (folders: string[]) => void
  onAddToPack: (packId: string) => void
  onRequestDelete: (pack: UserPackSummary) => void
  deletingPackId: string | null
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value))
}

export default function UserPackFoldersOrganizer({
  packs,
  extraFolders,
  onExtraFoldersChange,
  onAddToPack,
  onRequestDelete,
  deletingPackId,
}: UserPackFoldersOrganizerProps) {
  const router = useRouter()
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({})
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [newFolderPackId, setNewFolderPackId] = useState<string | null>(null)
  const [newFolderName, setNewFolderName] = useState('')
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [createFolderName, setCreateFolderName] = useState('')
  const [isPending, startTransition] = useTransition()

  const packFolders = useMemo(
    () =>
      groupUserPacksByFolder(
        packs.map((pack) => ({
          ...pack,
          name: pack.name,
          category: pack.category,
        }))
      ),
    [packs]
  )

  const folderLabels = useMemo(() => {
    const labels = new Set(packFolders.map((folder) => folder.label))
    for (const folder of extraFolders) {
      labels.add(folder)
    }
    return [...labels].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }))
  }, [packFolders, extraFolders])

  const displayFolders = useMemo(() => {
    const folders: UserPackFolder[] = packFolders.map((folder) => ({
      id: folder.id,
      label: folder.label,
      packs: folder.packs as UserPackSummary[],
    }))

    for (const label of extraFolders) {
      if (!folders.some((folder) => folder.label.toLowerCase() === label.toLowerCase())) {
        folders.push({
          id: `pending-${label.toLowerCase()}`,
          label,
          packs: [],
        })
      }
    }

    return folders.sort((a, b) => {
      const miscId = `folder-${USER_MISC_PACK_FOLDER_LABEL.toLowerCase()}`
      if (a.id === miscId) return 1
      if (b.id === miscId) return -1
      return a.label.localeCompare(b.label, 'pt-BR', { numeric: true })
    })
  }, [packFolders, extraFolders])

  useEffect(() => {
    setExpandedFolders((current) => {
      const next = { ...current }
      let changed = false

      for (const folder of displayFolders) {
        if (next[folder.id] === undefined) {
          next[folder.id] = displayFolders.length <= 2
          changed = true
        }
      }

      for (const folderId of Object.keys(next)) {
        if (!displayFolders.some((folder) => folder.id === folderId)) {
          delete next[folderId]
          changed = true
        }
      }

      return changed ? next : current
    })
  }, [displayFolders])

  const persistFolderChange = (
    packIds: string[],
    folderName: string | null,
    successMessage: string,
    createdFolderName?: string
  ) => {
    startTransition(async () => {
      const result = await setUserPacksFolderAction(packIds, folderName)
      if (!result.success) {
        notify.error(result.error)
        return
      }

      notify.success(successMessage)
      setRenamingFolderId(null)
      setRenameValue('')
      setNewFolderPackId(null)
      setNewFolderName('')
      setCreatingFolder(false)
      setCreateFolderName('')

      if (createdFolderName) {
        onExtraFoldersChange(
          extraFolders.filter((folder) => folder.toLowerCase() !== createdFolderName.toLowerCase())
        )
      }

      router.refresh()
    })
  }

  const startRenameFolder = (folder: UserPackFolder) => {
    if (folder.label === USER_MISC_PACK_FOLDER_LABEL) return
    setRenamingFolderId(folder.id)
    setRenameValue(folder.label)
  }

  const cancelRenameFolder = () => {
    setRenamingFolderId(null)
    setRenameValue('')
  }

  const saveRenameFolder = (folder: UserPackFolder) => {
    const nextName = renameValue.trim()
    if (!nextName) {
      notify.error('Digite um nome para a pasta.')
      return
    }

    if (nextName === folder.label) {
      cancelRenameFolder()
      return
    }

    if (
      folderLabels.some(
        (label) => label.toLowerCase() === nextName.toLowerCase() && label !== folder.label
      )
    ) {
      notify.error('Já existe uma pasta com esse nome na sua biblioteca.')
      return
    }

    if (folder.packs.length === 0) {
      onExtraFoldersChange(
        extraFolders.map((label) => (label === folder.label ? nextName : label))
      )
      cancelRenameFolder()
      notify.success(`Pasta renomeada para "${nextName}".`)
      return
    }

    persistFolderChange(
      folder.packs.map((pack) => pack.id),
      userFolderNameToStorage(nextName),
      `Pasta renomeada para "${nextName}".`
    )
  }

  const movePackToFolder = (packId: string, targetLabel: string) => {
    const normalizedTarget = targetLabel.trim()
    if (!normalizedTarget) return

    if (normalizedTarget === USER_MISC_PACK_FOLDER_LABEL) {
      persistFolderChange([packId], null, 'Pack movido para Sem pasta.')
      return
    }

    persistFolderChange([packId], normalizedTarget, `Pack movido para "${normalizedTarget}".`)
  }

  const confirmNewFolderMove = () => {
    if (!newFolderPackId) return

    const nextName = newFolderName.trim()
    if (!nextName) {
      notify.error('Digite o nome da nova pasta.')
      return
    }

    if (folderLabels.some((label) => label.toLowerCase() === nextName.toLowerCase())) {
      notify.error('Já existe uma pasta com esse nome na sua biblioteca.')
      return
    }

    persistFolderChange(
      [newFolderPackId],
      nextName,
      `Pack movido para "${nextName}".`,
      nextName
    )
  }

  const confirmCreateFolder = () => {
    const nextName = createFolderName.trim()
    if (!nextName) {
      notify.error('Digite o nome da nova pasta.')
      return
    }

    if (folderLabels.some((label) => label.toLowerCase() === nextName.toLowerCase())) {
      notify.error('Já existe uma pasta com esse nome na sua biblioteca.')
      return
    }

    onExtraFoldersChange([...extraFolders, nextName])
    setCreatingFolder(false)
    setCreateFolderName('')
    notify.success(`Pasta "${nextName}" criada. Mova packs para ela ou crie um novo pack nessa pasta.`)
  }

  const toggleFolder = (folderId: string) => {
    setExpandedFolders((current) => ({
      ...current,
      // Folders start open, so the first tap has to close them.
      [folderId]: !(current[folderId] ?? true),
    }))
  }

  const animatePack = useCallback((element: HTMLElement | null) => {
    if (!element) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from(element, { opacity: 0, y: 6, duration: 0.4, ease: 'power3.out' })
    })
    return () => media.revert()
  }, [])

  const renderPackCard = (pack: UserPackSummary, currentFolderLabel: string) => {
    const moveTargets = folderLabels.filter((label) => label !== currentFolderLabel)

    return (
      <article key={pack.id} ref={animatePack} className="gm-mypack">
        <div className="gm-mypack-top">
          <h3>{pack.name}</h3>
          <span className="gm-head-meta">{pack.cardCount} {pack.cardCount === 1 ? 'card' : 'cards'}</span>
        </div>
        {pack.description && <p className="gm-mypack-desc">{pack.description}</p>}
        <p className="gm-mypack-meta">
          <span>Criado em {formatDate(pack.createdAt)}</span>
          <span>{pack.assignmentStatus === 'completed' ? 'Rotina completa' : pack.assignmentId ? 'Na rotina' : 'Fora da rotina'}</span>
        </p>

        <div className="gm-mypack-actions">
          {pack.assignmentId ? (
            <Link href={`/play/${pack.assignmentId}`} transitionTypes={navForwardTransitionTypes} className="gm-link">
              Estudar <ArrowRight size={15} aria-hidden="true" />
            </Link>
          ) : (
            <Link href="/home" transitionTypes={navForwardTransitionTypes} className="gm-link">
              Iniciar Rotina <ArrowRight size={15} aria-hidden="true" />
            </Link>
          )}
          <button type="button" onClick={() => onAddToPack(pack.id)} className="gm-link">Adicionar</button>
          <button type="button" onClick={() => onRequestDelete(pack)} disabled={deletingPackId === pack.id} className="gm-link gm-link--danger">
            {deletingPackId === pack.id && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            Excluir
          </button>

          {newFolderPackId === pack.id ? (
            <div className="gm-inline-form">
              <input
                value={newFolderName}
                onChange={(event) => setNewFolderName(event.target.value)}
                placeholder="Nome da pasta"
                aria-label="Nome da pasta"
                className="gm-field"
                disabled={isPending}
              />
              <button type="button" onClick={confirmNewFolderMove} disabled={isPending} className="gm-icon-button" aria-label="Criar pasta e mover pack">
                {isPending ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewFolderPackId(null)
                  setNewFolderName('')
                }}
                disabled={isPending}
                className="gm-icon-button"
                aria-label="Cancelar nova pasta"
              >
                <X size={16} />
              </button>
            </div>
          ) : (
            <span className="gm-select">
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
                    movePackToFolder(pack.id, USER_MISC_PACK_FOLDER_LABEL)
                    return
                  }

                  movePackToFolder(pack.id, value)
                }}
                aria-label={`Mover ${pack.name} para outra pasta`}
              >
                <option value="" disabled>
                  Mover para...
                </option>
                {moveTargets.map((label) => (
                  <option key={label} value={label}>
                    {label}
                  </option>
                ))}
                {currentFolderLabel !== USER_MISC_PACK_FOLDER_LABEL && (
                  <option value="__misc__">{USER_MISC_PACK_FOLDER_LABEL}</option>
                )}
                <option value="__new__">+ Nova pasta...</option>
              </select>
            </span>
          )}
        </div>
      </article>
    )
  }

  const renderFolderHeader = (folder: UserPackFolder, isExpanded: boolean) => {
    const isRenaming = renamingFolderId === folder.id
    const canRename = folder.label !== USER_MISC_PACK_FOLDER_LABEL

    return (
      <div className="gm-folder-head">
        {isRenaming ? (
          <form className="gm-folder-rename" onSubmit={event => { event.preventDefault(); saveRenameFolder(folder) }}>
            <input value={renameValue} onChange={event => setRenameValue(event.target.value)}
              aria-label="Nome da pasta" className="gm-field" disabled={isPending} autoFocus />
            <button type="submit" disabled={isPending} className="gm-icon-button" aria-label="Salvar nome da pasta">
              {isPending ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
            </button>
            <button type="button" onClick={cancelRenameFolder} disabled={isPending} className="gm-icon-button" aria-label="Cancelar renomear pasta">
              <X size={16} />
            </button>
          </form>
        ) : (
          <button type="button" onClick={() => toggleFolder(folder.id)} className="gm-folder-toggle" aria-expanded={isExpanded}>
            <strong>{folder.label}</strong>
            <span className="gm-head-meta">{folder.packs.length} {folder.packs.length === 1 ? 'pack' : 'packs'}</span>
          </button>
        )}

        {!isRenaming && canRename && (
          <button
            type="button"
            onClick={() => startRenameFolder(folder)}
            disabled={isPending}
            className="gm-icon-button"
            title={`Renomear pasta ${folder.label}`}
            aria-label={`Renomear pasta ${folder.label}`}
          >
            <Pencil size={15} />
          </button>
        )}
      </div>
    )
  }

  if (displayFolders.length === 0 && !creatingFolder) {
    return (
      <div className="gm-empty">
        <h3 className="gm-h2">Nenhum pack <em>próprio ainda.</em></h3>
        <p className="gm-note">Use Criar pack para adicionar seus primeiros cards.</p>
      </div>
    )
  }

  return (
    <div className="gm-folder-list">
      <div className="gm-tools-head">
        <p className="gm-note">Suas pastas são só suas. Outros membros veem apenas o que você publicar.</p>

        {creatingFolder ? (
          <div className="gm-inline-form">
            <input
              value={createFolderName}
              onChange={(event) => setCreateFolderName(event.target.value)}
              aria-label="Nome da nova pasta"
              placeholder="Nome da nova pasta"
              className="gm-field"
              disabled={isPending}
              autoFocus
            />
            <button type="button" onClick={confirmCreateFolder} disabled={isPending} className="gm-icon-button" aria-label="Confirmar nova pasta">
              <Check size={16} />
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatingFolder(false)
                setCreateFolderName('')
              }}
              disabled={isPending}
              className="gm-icon-button"
              aria-label="Cancelar nova pasta"
            >
              <X size={16} />
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setCreatingFolder(true)} className="gm-link">
            <FolderPlus size={16} aria-hidden="true" />
            Nova pasta
          </button>
        )}
      </div>

      {displayFolders.map((folder) => {
        const isExpanded = expandedFolders[folder.id] ?? true

        return (
          <section key={folder.id} className="gm-folder" aria-label={folder.label}>
            {renderFolderHeader(folder, isExpanded)}

            {folder.packs.length > 0 ? (
              <Unfold open={isExpanded} className="gm-folder-packs">
                {() => folder.packs.map((pack) => renderPackCard(pack, folder.label))}
              </Unfold>
            ) : (
              <Unfold as="p" open={isExpanded} className="gm-note">Pasta vazia. Mova um pack para cá ou crie um pack escolhendo esta pasta.</Unfold>
            )}
          </section>
        )
      })}
    </div>
  )
}
