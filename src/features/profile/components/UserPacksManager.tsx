'use client'

import type { FormEvent } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CEFR_LEVELS, type CefrLevel } from '@/features/ai/lib/deckGeneration'
import { useRouter } from 'next/navigation'
import { ListPlus, Loader2, Plus, Save, Sparkles, Wand2, X } from 'lucide-react'
import {
  appendCardsToUserPackAction,
  createManualUserPackAction,
  deleteUserPackAction,
  previewUserDeckAction,
  saveUserDeckAction,
} from '@/app/profile-pack-actions'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import {
  groupUserPacksByFolder,
  USER_MISC_PACK_FOLDER_LABEL,
  userFolderNameToStorage,
} from '@/features/cards/lib/packFolders'
import { libraryFrostedSurface, sectionScrollMt } from '@/features/profile/lib/libraryUi'
import { notify } from '@/lib/toast'
import PressButton from '@/components/motion/PressButton'
import Unfold from '@/components/motion/Unfold'
import TransitionSlot from '@/components/motion/TransitionSlot'
import { useEntrance } from '@/components/motion/useEntrance'
import UserPackFoldersOrganizer from './UserPackFoldersOrganizer'
import { VOICES } from '@/lib/voices'

export type UserPackSummary = {
  id: string
  name: string
  description: string | null
  createdAt: string
  isPublic: boolean
  category: string | null
  cardCount: number
  assignmentId: string | null
  assignmentStatus: string | null
}

type GeneratedCard = {
  en: string
  pt: string
}

type Message = {
  type: 'success' | 'error'
  text: string
}

function parseManualCards(value: string) {
  const lines = value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  const cards: GeneratedCard[] = []
  let invalidCount = 0

  for (const line of lines) {
    const separator = ['|', '\t', '='].find((item) => line.includes(item))
    if (!separator) {
      invalidCount += 1
      continue
    }

    const separatorIndex = line.indexOf(separator)
    const en = line.slice(0, separatorIndex).replace(/\s+/g, ' ').trim()
    const pt = line.slice(separatorIndex + separator.length).replace(/\s+/g, ' ').trim()

    if (!en || !pt) {
      invalidCount += 1
      continue
    }

    cards.push({ en, pt })
  }

  return { cards, invalidCount, lineCount: lines.length }
}

export default function UserPacksManager({ packs, creationOpen, onOpenCreate, onCloseCreate }: {
  packs: UserPackSummary[]
  creationOpen: boolean
  onOpenCreate: () => void
  onCloseCreate: () => void
}) {
  const creationHeading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (creationOpen) creationHeading.current?.focus()
  }, [creationOpen])
  const router = useRouter()
  const [mode, setMode] = useState<'manual' | 'ai'>('manual')
  const [libraryExpanded, setLibraryExpanded] = useState(true)
  const [message, setMessage] = useState<Message | null>(null)

  const [targetPackId, setTargetPackId] = useState('new')
  const [manualName, setManualName] = useState('')
  const [manualDescription, setManualDescription] = useState('')
  const [manualCardsText, setManualCardsText] = useState('')
  const [manualVoice, setManualVoice] = useState<string>(VOICES[0].id)
  const [manualSaving, setManualSaving] = useState(false)

  const [aiTopic, setAiTopic] = useState('')
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiCount, setAiCount] = useState(10)
  const [aiLevel, setAiLevel] = useState<CefrLevel>('A2')
  const [aiVoice, setAiVoice] = useState<string>(VOICES[0].id)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiSaving, setAiSaving] = useState(false)
  const [previewCards, setPreviewCards] = useState<GeneratedCard[]>([])
  const [deletingPackId, setDeletingPackId] = useState<string | null>(null)
  const [packToDelete, setPackToDelete] = useState<UserPackSummary | null>(null)
  const [extraFolders, setExtraFolders] = useState<string[]>([])
  const [manualFolder, setManualFolder] = useState('')
  const [aiFolder, setAiFolder] = useState('')

  const manualPreview = useMemo(() => parseManualCards(manualCardsText), [manualCardsText])
  const selectedTargetPack = packs.find((pack) => pack.id === targetPackId) || null
  const folderOptions = useMemo(() => {
    const labels = new Set(groupUserPacksByFolder(packs).map((folder) => folder.label))
    for (const folder of extraFolders) labels.add(folder)
    return [...labels]
      .filter((label) => label !== USER_MISC_PACK_FOLDER_LABEL)
      .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }))
  }, [packs, extraFolders])

  const enterForm = useEntrance(4, 0.94)

  function resolveFolderName(selection: string) {
    if (!selection || selection === USER_MISC_PACK_FOLDER_LABEL) return null
    return userFolderNameToStorage(selection)
  }

  async function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage(null)

    if (manualPreview.cards.length === 0) {
      notify.error('Verifique os campos')
      setMessage({ type: 'error', text: 'Adicione pelo menos um card no formato Inglês | Português.' })
      return
    }

    setManualSaving(true)
    try {
      const result = targetPackId === 'new'
        ? await createManualUserPackAction({
            name: manualName,
            description: manualDescription,
            cards: manualPreview.cards,
            voice: manualVoice,
            folderName: resolveFolderName(manualFolder),
          })
        : await appendCardsToUserPackAction({
            packId: targetPackId,
            cards: manualPreview.cards,
            voice: manualVoice,
          })

      if (result.success) {
        notify.success('Pack adicionado com sucesso')
        setMessage({
          type: 'success',
          text: targetPackId === 'new'
            ? `Pack privado criado com ${result.cardCount} cards.`
            : `${result.cardCount} cards adicionados ao pack.`,
        })
        setManualName('')
        setManualDescription('')
        setManualCardsText('')
        setManualFolder('')
        setTargetPackId('new')
        router.refresh()
      } else {
        notify.error('Verifique os campos')
        setMessage({ type: 'error', text: result.error })
      }
    } catch {
      notify.error('Verifique os campos')
      setMessage({ type: 'error', text: 'Erro ao salvar os cards. Tente novamente.' })
    } finally {
      setManualSaving(false)
    }
  }

  async function handleAiPreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage(null)
    setAiLoading(true)
    setPreviewCards([])

    try {
      const result = await previewUserDeckAction(aiTopic, aiCount, aiPrompt, aiLevel)
      if (result.success) {
        setPreviewCards(result.cards)
        setMessage({ type: 'success', text: `${result.cards.length} cards gerados para revisão.` })
      } else {
        notify.error('Verifique os campos')
        setMessage({ type: 'error', text: result.error })
      }
    } catch {
      notify.error('Verifique os campos')
      setMessage({ type: 'error', text: 'Falha ao gerar prévia por IA.' })
    } finally {
      setAiLoading(false)
    }
  }

  async function handleAiSave() {
    if (previewCards.length === 0) return

    setMessage(null)
    setAiSaving(true)

    try {
      const result = await saveUserDeckAction(aiTopic, previewCards, aiVoice, resolveFolderName(aiFolder), aiLevel)
      if (result.success) {
        notify.success('Pack adicionado com sucesso')
        setMessage({ type: 'success', text: `Pack gerado salvo com ${result.cardCount} cards.` })
        setAiTopic('')
        setAiPrompt('')
        setPreviewCards([])
        setAiFolder('')
        router.refresh()
      } else {
        notify.error('Verifique os campos')
        setMessage({ type: 'error', text: result.error })
      }
    } catch {
      notify.error('Verifique os campos')
      setMessage({ type: 'error', text: 'Erro ao salvar o pack gerado.' })
    } finally {
      setAiSaving(false)
    }
  }

  async function handleDeletePack(pack: UserPackSummary) {
    setPackToDelete(null)
    setMessage(null)
    setDeletingPackId(pack.id)

    try {
      const result = await deleteUserPackAction(pack.id)
      if (result.success) {
        setMessage({ type: 'success', text: 'Pack excluído.' })
        router.refresh()
      } else {
        notify.error('Verifique os campos')
        setMessage({ type: 'error', text: result.error })
      }
    } catch {
      notify.error('Verifique os campos')
      setMessage({ type: 'error', text: 'Erro ao excluir o pack.' })
    } finally {
      setDeletingPackId(null)
    }
  }

  return (
    <section id="packs" className={`gm-tools ${sectionScrollMt}`} aria-labelledby="saved-packs-title">
      <header className="gm-tools-head">
        <div>
          <h2 id="saved-packs-title" className="gm-h2">Packs e pastas</h2>
          <p>{packs.length} {packs.length === 1 ? 'pack' : 'packs'} na sua conta, todos privados.</p>
        </div>
        <button type="button" className="g-pill g-pill--ghost g-pill--small" aria-controls="pack-creation" aria-expanded={creationOpen}
          onClick={() => { setMode('manual'); setTargetPackId('new'); onOpenCreate() }}>
          <Plus size={16} aria-hidden="true" /> Criar pack
        </button>
      </header>

      <Unfold as="article" open={creationOpen} keepMounted id="pack-creation" className="gm-create">
        <div className="gm-create-top">
          <h2 id="user-packs-title" ref={creationHeading} tabIndex={-1} className="gm-h2">Criar pack</h2>
          <button type="button" onClick={onCloseCreate} aria-label="Recolher criação de pack" className="gm-icon-button"><X size={18} aria-hidden="true" /></button>
        </div>

        <div className="gm-tabs" role="group" aria-label="Como criar">
          <button type="button" onClick={() => setMode('manual')} aria-pressed={mode === 'manual'}>
            <ListPlus size={16} aria-hidden="true" />
            Manual
          </button>
          <button type="button" onClick={() => setMode('ai')} aria-pressed={mode === 'ai'}>
            <Sparkles size={16} aria-hidden="true" />
            Gerar com IA
          </button>
        </div>

        <TransitionSlot duration={0.3} enterY={-4} enterOpacity={0.94} exitY={-10}>
          {message && (
            <p key="message" className="gm-flash" data-tone={message.type} role={message.type === 'error' ? 'alert' : 'status'}>
              {message.text}
            </p>
          )}
        </TransitionSlot>

        {mode === 'manual' ? (
          <form ref={enterForm} onSubmit={handleManualSubmit} className="gm-form">
            <div className="gm-field-group">
              <label htmlFor="target-pack" className="gm-label">Destino dos cards</label>
              <select id="target-pack" value={targetPackId} onChange={(event) => setTargetPackId(event.target.value)} className="gm-field">
                <option value="new">Criar novo pack privado</option>
                {packs.map((pack) => <option key={pack.id} value={pack.id}>{pack.name}</option>)}
              </select>
              {selectedTargetPack && <span className="gm-hint">Os cards entram em {selectedTargetPack.name}.</span>}
            </div>

            {targetPackId === 'new' && (
              <>
                <div className="gm-form-row">
                  <div className="gm-field-group">
                    <label htmlFor="manual-name" className="gm-label">Nome do Pack</label>
                    <input id="manual-name" value={manualName} onChange={(event) => setManualName(event.target.value)}
                      className="gm-field" placeholder="Ex: Business Meeting Essentials" required />
                  </div>
                  <div className="gm-field-group">
                    <label htmlFor="manual-description" className="gm-label">Descrição</label>
                    <input id="manual-description" value={manualDescription} onChange={(event) => setManualDescription(event.target.value)}
                      className="gm-field" placeholder="Ex: Frases cruciais para trabalho" />
                  </div>
                </div>
                <div className="gm-field-group">
                  <label htmlFor="manual-folder" className="gm-label">Pasta privada</label>
                  <select id="manual-folder" value={manualFolder} onChange={(event) => setManualFolder(event.target.value)} className="gm-field">
                    <option value="">{USER_MISC_PACK_FOLDER_LABEL}</option>
                {folderOptions.map((folder) => <option key={folder} value={folder}>{folder}</option>)}
                  </select>
                </div>
              </>
            )}

            <div className="gm-field-group">
              <div className="gm-label-row">
                <label htmlFor="manual-cards" className="gm-label">Cards (Inglês | Tradução)</label>
                <small>Um por linha</small>
              </div>
              <textarea id="manual-cards" value={manualCardsText} onChange={(event) => setManualCardsText(event.target.value)}
                className="gm-field" rows={6}
                placeholder={'I would like to clarify... | Eu gostaria de esclarecer...\nCould you elaborate? | Você poderia detalhar isso?'}
                required />
            </div>

            <div className="gm-field-group">
              <label htmlFor="manual-voice" className="gm-label">Voz de pronúncia</label>
              <select id="manual-voice" value={manualVoice} onChange={(event) => setManualVoice(event.target.value)} className="gm-field">
                {VOICES.map((voice) => <option key={voice.id} value={voice.id}>{voice.name} · {voice.meta}</option>)}
              </select>
            </div>

            <div className="gm-form-foot">
              <p className="gm-tally" aria-live="polite">
                <span><strong>{manualPreview.cards.length}</strong>válidos</span>
                <span><strong>{manualPreview.invalidCount}</strong>inválidos</span>
              </p>
              <PressButton type="submit" disabled={manualSaving} hoverScale={1.01} pressedScale={0.98} className="g-pill">
                {manualSaving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save size={17} aria-hidden="true" />}
                {manualSaving ? 'Salvando...' : targetPackId === 'new' ? 'Criar Pack' : 'Adicionar Cards'}
              </PressButton>
            </div>
          </form>
        ) : (
          <div ref={enterForm} className="gm-form">
            <form onSubmit={handleAiPreview} className="gm-form">
              <div className="gm-field-group">
                <label htmlFor="ai-topic" className="gm-label">Tema ou Assunto</label>
                <input id="ai-topic" value={aiTopic} onChange={(event) => setAiTopic(event.target.value)}
                  className="gm-field" placeholder="Ex: Diálogo em uma cafeteria em NY" required />
              </div>

              <div className="gm-field-group">
                <label htmlFor="ai-level" className="gm-label">Nível</label>
                <select id="ai-level" value={aiLevel} onChange={(event) => setAiLevel(event.target.value as CefrLevel)} className="gm-field">
                  {CEFR_LEVELS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
                <span className="gm-hint">{CEFR_LEVELS.find((item) => item.value === aiLevel)?.hint}</span>
              </div>

              <div className="gm-form-row gm-form-row--narrow">
                <div className="gm-field-group">
                  <label htmlFor="ai-count" className="gm-label">Cards</label>
                  <input id="ai-count" type="number" min={1} max={30} value={aiCount}
                    onChange={(event) => setAiCount(Number.parseInt(event.target.value, 10) || 10)} className="gm-field" />
                </div>
                <div className="gm-field-group">
                  <label htmlFor="ai-voice" className="gm-label">Voz de pronúncia</label>
                  <select id="ai-voice" value={aiVoice} onChange={(event) => setAiVoice(event.target.value)} className="gm-field">
                    {VOICES.map((voice) => <option key={voice.id} value={voice.id}>{voice.name} · {voice.meta}</option>)}
                  </select>
                </div>
              </div>

              <div className="gm-field-group">
                <label htmlFor="ai-prompt" className="gm-label">Foco ou instruções</label>
                <textarea id="ai-prompt" value={aiPrompt} onChange={(event) => setAiPrompt(event.target.value)} rows={3}
                  className="gm-field" placeholder="Opcional: phrasal verbs, linguagem formal, conversa casual..." />
              </div>

              <div className="gm-field-group">
                <label htmlFor="ai-folder" className="gm-label">Pasta privada</label>
                <select id="ai-folder" value={aiFolder} onChange={(event) => setAiFolder(event.target.value)} className="gm-field">
                  <option value="">{USER_MISC_PACK_FOLDER_LABEL}</option>
                {folderOptions.map((folder) => <option key={folder} value={folder}>{folder}</option>)}
                </select>
              </div>

              <div className="gm-form-foot">
                <PressButton type="submit" disabled={aiLoading} hoverScale={1.01} pressedScale={0.98} className="g-pill">
                  {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Wand2 size={17} aria-hidden="true" />}
                  {aiLoading ? 'Gerando...' : 'Gerar com IA'}
                </PressButton>
              </div>
            </form>

            <div className="gm-field-group" aria-live="polite">
              <div className="gm-label-row">
                <span className="gm-label">Revisão dos cards</span>
                <small>{previewCards.length} gerados</small>
              </div>
              {previewCards.length > 0 ? (
                <ul className="gm-preview">
                  {previewCards.map((card, index) => (
                    <li key={`${card.en}-${index}`}><strong lang="en">{card.en}</strong><span>{card.pt}</span></li>
                  ))}
                </ul>
              ) : (
                <p className="gm-preview-empty">Os cards aparecem aqui para você conferir antes de salvar.</p>
              )}
            </div>

            <div className="gm-form-foot">
              <PressButton type="button" disabled={previewCards.length === 0 || aiSaving} onClick={handleAiSave}
                hoverScale={1.01} pressedScale={0.98} className="g-pill g-pill--ghost">
                {aiSaving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save size={17} aria-hidden="true" />}
                {aiSaving ? 'Salvando...' : 'Salvar na biblioteca'}
              </PressButton>
            </div>
          </div>
        )}
      </Unfold>

      <div className="gm-folders">
        <button type="button" className="gm-folder-toggle gm-folders-toggle" aria-expanded={libraryExpanded}
          onClick={() => setLibraryExpanded(current => !current)}>
          <strong>Suas pastas</strong>
        </button>
        <Unfold open={libraryExpanded} className="gm-folders-body">
            <UserPackFoldersOrganizer
              packs={packs}
              extraFolders={extraFolders}
              onExtraFoldersChange={setExtraFolders}
              onAddToPack={(packId) => {
                setMode('manual')
                setTargetPackId(packId)
                onOpenCreate()
                if (creationOpen) creationHeading.current?.focus()
              }}
              onRequestDelete={setPackToDelete}
              deletingPackId={deletingPackId}
            />
        </Unfold>
      </div>
      {packToDelete && (
        <ConfirmDialog
          title="Excluir pack"
          description={`Excluir "${packToDelete.name}" e todos os cards dele?`}
          confirmLabel="Excluir"
          surfaceClassName={libraryFrostedSurface}
          onCancel={() => setPackToDelete(null)}
          onConfirm={() => {
            void handleDeletePack(packToDelete)
          }}
        />
      )}
    </section>
  )
}
