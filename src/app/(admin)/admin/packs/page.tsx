'use client'
import { VOICES, TTS_DEFAULT_VOICE } from '@/lib/voices'
import { WELCOME_TEXT } from '@/lib/audioRoles'
import { hasCardAudio } from '@/lib/staticAudio'

import styles from '@/features/admin/components/AdminWorkspace.module.css'
import DataLoadState from '@/components/ui/DataLoadState'

import WorkspaceSections from '@/components/ui/WorkspaceSections'
import { useState, useEffect, useTransition, useRef, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { createPack, deletePack, createCard, deleteCard, importPackWithCards, updateCard, updatePack, addCardsToExistingPack } from '@/app/actions'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import ModalPortal from '@/components/ui/ModalPortal'
import { useAnimatedDismiss } from '@/components/motion/useAnimatedDismiss'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { parseBulkImport, parseJsonImport } from '@/features/cards/lib/textImportParser'
import { formatAcceptedTranslations } from '@/features/cards/lib/cardTranslations'
import PackCardsOrganizer from './PackCardsOrganizer'
import PackLibraryOrganizer from './PackLibraryOrganizer'
import { analyzeImportCards, type ImportAnalysis } from '@/features/cards/lib/importCards'
import { notify } from '@/lib/toast'
import type { Pack, Card } from '@/types/database.types'
import { groupPacksByFolder } from '@/features/cards/lib/packFolders'
import { AdminMotionSection } from '@/features/admin/components/AdminMotion'
import PacksHeader from './PacksHeader'
import { fieldClass, fieldLabel } from '@/features/admin/lib/adminPacksUi'
import { ArrowRight, AudioLines, Check, FolderOpen, ListPlus, Lock, Package, PackagePlus, Plus, Sprout, Tag, Trash2, Loader2, BookOpen, Upload, FileText, Edit2, CheckCircle2, AlertCircle, Mic, Play, Users } from 'lucide-react'
import { stagger } from '@/lib/stagger'

type PendingDeleteAction =
  | { type: 'pack'; id: string; name: string }
  | { type: 'card'; id: string; name: string }

export default function PacksPage() {
  const [loadingPacks, setLoadingPacks] = useState(true)
  const [packsLoadError, setPacksLoadError] = useState(false)
  const loadVersion = useRef(0)
  const importVersion = useRef(0)
  const [packs, setPacks] = useState<(Pack & { cards: Card[] })[]>([])
  const [selectedPack, setSelectedPack] = useState<string | null>(null)
  const [contentView, setContentView] = useState("biblioteca")
  function changeContentView(view: string) {
    if (view !== "importar") cancelFileImport()
    setShowImport(view === "importar")
    setShowNewPack(view === "novo")
    setContentView(view === "audio" ? "audio" : "biblioteca")
  }
  const [newPackVisibility, setNewPackVisibility] = useState<'public' | 'private'>('public')
  const [showNewPack, setShowNewPack] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [importPreview, setImportPreview] = useState<{
    name: string
    description?: string
    level?: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
    cards: { en: string; pt: string }[]
    source: string
    analysis: ImportAnalysis
  } | null>(null)
  const [importMode, setImportMode] = useState<'new' | 'existing'>('new')
  const [selectedPackForImport, setSelectedPackForImport] = useState<string>('')
  const [importPackVisibility, setImportPackVisibility] = useState<'private' | 'public'>('public')
  const [importError, setImportError] = useState<string | null>(null)
  const [importLoading, setImportLoading] = useState(false)
  const [autoGenerateTts, setAutoGenerateTts] = useState(true)
  const [ttsState, setTtsState] = useState<{ active: boolean; currentCount: number; totalCount: number; failedCount: number; currentPhrase?: string } | null>(null)
  const [editingCard, setEditingCard] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({ en: '', pt: '', acceptedTranslations: '' })
  const [editingPack, setEditingPack] = useState<string | null>(null)
  const [packEditForm, setPackEditForm] = useState({ name: '', description: '', level: '' })
  const [actionError, setActionError] = useState<string | null>(null)
  const [showRegenerateTts, setShowRegenerateTts] = useState<string | null>(null)
  const [pendingDeleteAction, setPendingDeleteAction] = useState<PendingDeleteAction | null>(null)
  const [regenerateVoice, setRegenerateVoice] = useState<string>(TTS_DEFAULT_VOICE)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const selectedPackDetailRef = useRef<HTMLDivElement>(null)
  const regenerateModalRef = useRef<HTMLDivElement>(null)
  
  const [selectedVoice, setSelectedVoice] = useState<string>(TTS_DEFAULT_VOICE)
  const [previewingVoice, setPreviewingVoice] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  async function handlePreviewVoice(e?: React.MouseEvent, voiceToPreview?: string) {
    if (e) {
       e.preventDefault()
       e.stopPropagation()
    }
    if (previewingVoice) return
    setPreviewingVoice(true)
    if (audioRef.current) audioRef.current.pause()

    const voice = voiceToPreview || selectedVoice

    try {
      const previewText = WELCOME_TEXT
      const url = `/api/tts/preview?voice=${encodeURIComponent(voice)}&text=${encodeURIComponent(previewText)}`
      const res = await fetch(url)
      if (!res.ok) {
        const errText = await res.text()
        if (res.status === 503 || errText.includes('503') || errText.includes('UNAVAILABLE')) {
          notify.error('Erro ao carregar dados')
        } else {
          notify.error('Erro ao carregar dados')
        }
        setPreviewingVoice(false)
        return
      }
      const blob = await res.blob()
      if (blob.size === 0) {
        setPreviewingVoice(false)
        return
      }
      const blobUrl = URL.createObjectURL(blob)
      const audio = new Audio(blobUrl)
      audioRef.current = audio
      audio.onended = () => { setPreviewingVoice(false); URL.revokeObjectURL(blobUrl) }
      audio.onerror = () => {
        setPreviewingVoice(false)
        URL.revokeObjectURL(blobUrl)
      }
      await audio.play()
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        setPreviewingVoice(false)
        return
      }
      setPreviewingVoice(false)
    }
  }

  const activePack = packs.find((p) => p.id === selectedPack)
  const selectedImportPack = packs.find((pack) => pack.id === selectedPackForImport)
  const importAnalysis = useMemo(() => {
    if (!importPreview) return null

    return analyzeImportCards(
      importPreview.cards,
      importMode === 'existing' && selectedImportPack
        ? (selectedImportPack.cards || []).map((card) => ({
            en: card.english_phrase || card.en || '',
            pt: card.portuguese_translation || card.pt || '',
          }))
        : []
    )
  }, [importMode, importPreview, selectedImportPack])

  async function loadPacks() {
    const version = ++loadVersion.current
    setLoadingPacks(true); setPacksLoadError(false)
    try {
      const supabase = createClient()
      const {data,error} = await supabase.from('packs').select('*, cards(*)').order('created_at',{ascending:false})
      if (version !== loadVersion.current) return
      if (error) throw error
      setPacks((data || []) as (Pack & {cards:Card[]})[])
    } catch { if (version === loadVersion.current) setPacksLoadError(true) }
    finally { if (version === loadVersion.current) setLoadingPacks(false) }
  }
  useEffect(() => {
    void loadPacks()
    const requests = loadVersion
    const imports = importVersion
    return () => {
      requests.current++
      imports.current++
    }
  }, [])

  useEffect(() => {
    if (!selectedPack || typeof window === 'undefined') return

    const frame = window.requestAnimationFrame(() => {
      selectedPackDetailRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    })

    return () => window.cancelAnimationFrame(frame)
  }, [selectedPack])

  useEffect(() => {
    if (ttsState?.active) {
      document.body.style.overflow = 'hidden'
      return () => { document.body.style.overflow = '' }
    }
  }, [ttsState?.active])

  const dismissRegenerate = useAnimatedDismiss(regenerateModalRef)
  const closeRegenerate = () => dismissRegenerate(() => setShowRegenerateTts(null))

  useFocusTrap({
    active: showRegenerateTts !== null,
    containerRef: regenerateModalRef,
    onClose: closeRegenerate,
  })

  async function generateTtsForPack(packId: string) {
    const supabase = createClient()
    const { data: withoutLink } = await supabase
      .from('cards')
      .select('id, english_phrase')
      .eq('pack_id', packId)
      .is('audio_url', null)
    // Frases com gravação publicada já têm voz; só as realmente mudas entram na fila.
    const cards = withoutLink?.filter((card) => !hasCardAudio(card))

    if (!cards || cards.length === 0) return

    setTtsState({ active: true, currentCount: 0, totalCount: cards.length, failedCount: 0 })

    let current = 0
    let failed = 0
    for (const card of cards) {
      setTtsState(prev => prev ? { ...prev, currentPhrase: card.english_phrase } : null)
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cardId: card.id, text: card.english_phrase, voice: selectedVoice })
        })
        if (!res.ok) failed++
      } catch {
        failed++
      }
      current++
      setTtsState(prev => prev ? { ...prev, currentCount: current, failedCount: failed } : null)
    }

    setTtsState(null)
    loadPacks()
    return { generated: current - failed, failed }
  }

  async function generateAllMissingTts() {
    const missingCards = packs.flatMap(p => p.cards).filter(c => !hasCardAudio(c))
    if (missingCards.length === 0) return

    setTtsState({ active: true, currentCount: 0, totalCount: missingCards.length, failedCount: 0 })

    let current = 0
    let failed = 0
    for (const card of missingCards) {
      if (!card.english_phrase) continue
      const phrase = card.english_phrase
      setTtsState(prev => prev ? { ...prev, currentPhrase: phrase } : null)
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cardId: card.id, text: phrase, voice: selectedVoice })
        })
        if (!res.ok) failed++
      } catch {
        failed++
      }
      current++
      setTtsState(prev => prev ? { ...prev, currentCount: current, failedCount: failed } : null)
    }

    setTtsState(null)
    loadPacks()
    notify.success(`Geração concluída! ${current - failed} áudios gerados.`)
  }

  async function regenerateAllTtsForPack(packId: string) {
    const supabase = createClient()
    const { data: cards } = await supabase
      .from('cards')
      .select('id, english_phrase')
      .eq('pack_id', packId)

    if (!cards || cards.length === 0) {
      notify.error('Erro ao carregar dados')
      setShowRegenerateTts(null)
      return
    }

    setTtsState({ active: true, currentCount: 0, totalCount: cards.length, failedCount: 0 })
    setShowRegenerateTts(null)

    let current = 0
    let failed = 0
    for (const card of cards) {
      if (!card.english_phrase) {
        failed++
        current++
        continue
      }
      setTtsState(prev => prev ? { ...prev, currentPhrase: card.english_phrase } : null)
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cardId: card.id, text: card.english_phrase, voice: regenerateVoice })
        })
        if (!res.ok) failed++
      } catch {
        failed++
      }
      current++
      setTtsState(prev => prev ? { ...prev, currentCount: current, failedCount: failed } : null)
    }

    setTtsState(null)
    loadPacks()
    notify.success(`Regeneração concluída! ${current - failed} áudios atualizados.`)
  }

  async function regenerateSingleCardTts(cardId: string, text: string) {
    if (!text) return
    
    setTtsState({ 
      active: true, 
      currentCount: 0, 
      totalCount: 1, 
      failedCount: 0,
      currentPhrase: text
    })

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId, text, voice: selectedVoice })
      })
      
      if (!res.ok) {
        throw new Error('Erro na geração do áudio')
      }
      
      loadPacks()
    } catch {
      notify.error('Erro ao carregar dados')
    } finally {
      setTtsState(null)
    }
  }

  function handleCreatePack(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    startTransition(async () => {
      setActionError(null)
      try {
	        const result = await createPack(formData)
	        if (result?.success) {
	          form.reset()
	          setShowNewPack(false)
	          loadPacks()
	          notify.success('Pack adicionado com sucesso')
	          return
	        }
	        notify.error('Verifique os campos')
	        setActionError(result?.error || 'Não foi possível criar o pack.')
	      } catch (error) {
	        notify.error('Verifique os campos')
	        setActionError('Erro ao criar pack: ' + (error instanceof Error ? error.message : 'Erro desconhecido'))
	      }
    })
  }

  async function handleDeletePack(id: string) {
    setPendingDeleteAction(null)
    startTransition(async () => {
      setActionError(null)
      try {
	        const result = await deletePack(id)
	        if (result?.error) {
	          notify.error('Verifique os campos')
	          setActionError(result.error)
	          return
	        }
        setSelectedPack(null)
        setEditingPack(null)
        setEditingCard(null)
	        loadPacks()
	      } catch (error) {
	        notify.error('Verifique os campos')
	        setActionError('Erro ao excluir pack: ' + (error instanceof Error ? error.message : 'Erro desconhecido'))
	      }
    })
  }

  async function handleCreateCard(formData: FormData) {
    startTransition(async () => {
      setActionError(null)
      try {
	        const result = await createCard(formData)
	        if (result?.success) {
	          loadPacks()
	          notify.success('Pack adicionado com sucesso')
	          return
	        }
	        notify.error('Verifique os campos')
	        setActionError(result?.error || 'Não foi possível adicionar o card.')
	      } catch (error) {
	        notify.error('Verifique os campos')
	        setActionError('Erro ao adicionar card: ' + (error instanceof Error ? error.message : 'Erro desconhecido'))
	      }
    })
  }

  async function handleDeleteCard(id: string) {
    setPendingDeleteAction(null)
    startTransition(async () => {
      setActionError(null)
      try {
	        const result = await deleteCard(id)
	        if (result?.error) {
	          notify.error('Verifique os campos')
	          setActionError(result.error)
	          return
	        }
        if (editingCard === id) {
          setEditingCard(null)
          setEditForm({ en: '', pt: '', acceptedTranslations: '' })
        }
	        loadPacks()
	      } catch (error) {
	        notify.error('Verifique os campos')
	        setActionError('Erro ao excluir card: ' + (error instanceof Error ? error.message : 'Erro desconhecido'))
	      }
    })
  }

  async function handleUpdateCard(cardId: string) {
    startTransition(async () => {
      setActionError(null)
      try {
        const result = await updateCard(cardId, editForm)
	        if (result?.success) {
	          setEditingCard(null)
	          setEditForm({ en: '', pt: '', acceptedTranslations: '' })
	          loadPacks()
	          return
	        }
	        notify.error('Verifique os campos')
	        setActionError(result?.error || 'Não foi possível atualizar o card.')
	      } catch (error) {
	        notify.error('Verifique os campos')
	        setActionError('Erro ao atualizar card: ' + (error instanceof Error ? error.message : 'Erro desconhecido'))
	      }
    })
  }

  async function handleUpdatePack(packId: string) {
    if (!packEditForm.name) return
    
    const formData = new FormData()
    formData.append('name', packEditForm.name)
    formData.append('description', packEditForm.description)
    formData.append('difficulty', packEditForm.level)
    
    startTransition(async () => {
      setActionError(null)
      try {
        const result = await updatePack(packId, formData)
	        if (result?.success) {
	          setEditingPack(null)
	          loadPacks()
	          return
	        }
	        notify.error('Verifique os campos')
	        setActionError(result?.error || 'Não foi possível atualizar o pack.')
	      } catch (error) {
	        notify.error('Verifique os campos')
	        setActionError('Erro ao atualizar pack: ' + (error instanceof Error ? error.message : 'Erro desconhecido'))
	      }
    })
  }

  async function handleFileImport(file: File) {
    const version = ++importVersion.current
    setImportLoading(true)
    setImportError(null)
    setImportPreview(null)

    try {
      const ext = file.name.toLowerCase()
      if (ext.endsWith('.apkg')) {
        const { parseApkg } = await import('@/features/cards/lib/apkgParser')
        if (version !== importVersion.current) return
        const result = await parseApkg(file)
        if (version !== importVersion.current) return
        const cards = result.cards.map((c: { front: string; back: string }) => ({ en: c.front, pt: c.back }))
        setImportPreview({
          name: result.deckName,
          description: result.description,
          level: 'B1',
          cards,
          analysis: analyzeImportCards(cards),
          source: 'apkg'
        })
      } else if (ext.endsWith('.json')) {
        const text = await file.text()
        if (version !== importVersion.current) return
        const result = parseJsonImport(text)
        if (result) {
          const cards = result.cards.map((c: { front: string; back: string; en?: string; pt?: string }) => ({ 
            en: c.en || c.front || '', 
            pt: c.pt || c.back || '' 
          }))
          setImportPreview({
            name: result.name,
            cards,
            analysis: analyzeImportCards(cards),
            level: 'B1',
            source: 'json'
          })
        } else {
          setImportError('Formato JSON inválido')
        }
      } else if (ext.endsWith('.csv') || ext.endsWith('.txt')) {
        const text = await file.text()
        if (version !== importVersion.current) return
        const cards = parseBulkImport(text)
        const normalizedCards = cards.map((c: { en?: string; pt?: string; front?: string; back?: string }) => ({ 
          en: c.en || c.front || '', 
          pt: c.pt || c.back || '' 
        }))
        setImportPreview({
          name: file.name.replace(/\.[^/.]+$/, ''),
          cards: normalizedCards,
          analysis: analyzeImportCards(normalizedCards),
          level: 'B1',
          source: ext.endsWith('.csv') ? 'csv' : 'text'
        })
      } else {
        setImportError('Formato não suportado')
      }
    } catch (error) {
      if (version === importVersion.current) {
        setImportError('Erro ao processar: ' + (error instanceof Error ? error.message : 'Erro desconhecido'))
      }
    } finally {
      if (version === importVersion.current) setImportLoading(false)
    }
  }

  function handleTextImport() {
    const text = textareaRef.current?.value || ''
    if (!text.trim()) {
      setImportError('Cole o texto para importar')
      return
    }
    const cards = parseBulkImport(text)
    if (cards.length === 0) {
      setImportError('Nenhum card encontrado')
      return
    }
    setImportPreview({
      name: 'Pack Importado',
      cards: cards.map(c => ({ en: c.front, pt: c.back })),
      analysis: analyzeImportCards(cards.map(c => ({ en: c.front, pt: c.back }))),
      level: 'B1',
      source: 'text'
    })
    setImportError(null)
  }

  function cancelFileImport() {
    importVersion.current++
    setImportLoading(false)
  }

  function handleToggleImportPanel() {
    const next = !showImport
    setShowImport(next)
    setActionError(null)

    if (next) {
      setShowNewPack(false)
      return
    }

    setImportPreview(null)
    setImportError(null)
    cancelFileImport()
    setImportMode('new')
    setImportPackVisibility('public')
    setSelectedPackForImport('')

    if (textareaRef.current) textareaRef.current.value = ''
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function clearImportPreview() {
    cancelFileImport()
    setImportPreview(null)
    setImportError(null)

    if (textareaRef.current) textareaRef.current.value = ''
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function handleImportFileSelection(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    event.target.value = ''
    void handleFileImport(file)
  }

  async function confirmImport() {
    if (!importPreview) return
    setImportError(null)

    if (importMode === 'existing' && !selectedPackForImport) {
      setImportError('Selecione um pack')
      return
    }
    if (!importAnalysis || importAnalysis.validCards.length === 0) {
      setImportError('Nenhum card válido')
      return
    }

    startTransition(async () => {
      setActionError(null)
      try {
        if (importMode === 'existing') {
          const result = await addCardsToExistingPack({
            packId: selectedPackForImport,
            cards: importAnalysis.validCards
          })
          if (result?.success) {
            clearImportPreview()
            setShowImport(false)
            setImportMode('new')
	            setSelectedPackForImport('')
	            if (autoGenerateTts) await generateTtsForPack(result.packId!)
	            loadPacks()
	            notify.success('Pack adicionado com sucesso')
	          } else if (result?.error) {
	            notify.error('Verifique os campos')
	            setActionError(result.error)
	          }
	        } else {
          const result = await importPackWithCards({
            name: importPreview.name,
            description: importPreview.description,
            level: importPreview.level,
            visibility: importPackVisibility,
            cards: importAnalysis.validCards
          })
          if (result?.success) {
            clearImportPreview()
	            setShowImport(false)
	            setImportPackVisibility('public')
	            if (autoGenerateTts) await generateTtsForPack(result.packId!)
	            loadPacks()
	            notify.success('Pack adicionado com sucesso')
	          } else if (result?.error) {
	            notify.error('Verifique os campos')
	            setActionError(result.error)
	          }
	        }
	      } catch (err) {
	        notify.error('Verifique os campos')
	        setActionError('Erro: ' + (err instanceof Error ? err.message : 'Erro desconhecido'))
	      }
    })
  }

  const totalCards = packs.reduce((sum, pack) => sum + (pack.cards?.length || 0), 0)
  const missingAudioCount = packs.reduce((sum, pack) => sum + (pack.cards || []).filter((card) => !hasCardAudio(card)).length, 0)

  const publicPackCount = packs.filter((pack) => pack.is_public).length
  const folderCount = groupPacksByFolder(packs).length
  const audioHealth = totalCards > 0 ? Math.round(((totalCards - missingAudioCount) / totalCards) * 100) : 100

  const telemetry = [
    { tone: 'grammar', label: 'Packs', value: packs.length.toLocaleString('pt-BR'), icon: Package },
    { tone: 'vocabulary', label: 'Cards', value: totalCards.toLocaleString('pt-BR'), icon: BookOpen },
    { tone: 'tutor', label: 'Pastas', value: String(folderCount), icon: Package },
    { tone: 'reading', label: 'Públicos', value: publicPackCount.toLocaleString('pt-BR'), icon: BookOpen },
    { tone: 'warning', label: 'Sem áudio', value: missingAudioCount.toLocaleString('pt-BR'), icon: Mic },
    { tone: 'listening', label: 'Áudio OK', value: `${audioHealth}%`, icon: Mic },
  ] as const

  if (loadingPacks || packsLoadError) return <DataLoadState title="Conteúdo" loading={loadingPacks} onRetry={() => void loadPacks()} />

  return (
    <div className="gm gm--wide gm-admin gm-admin-tools gm-admin-packs" data-granola="admin">
          <PacksHeader
            packCount={packs.length}
            action={<>
                <button
                  type="button"
                  onClick={() => { cancelFileImport(); setShowImport(false); setShowNewPack(!showNewPack) }}
                  data-testid="open-new-pack"
                  className="g-pill"
                >
                  {showNewPack ? 'Fechar novo pack' : 'Criar pack'}
                </button>
                <button type="button" onClick={handleToggleImportPanel} className="gm-link">
                  {showImport ? 'Fechar importação' : 'Importar frases'}
                </button>
            </>}
          />

        <dl className="gm-stats gm-admin-stats" aria-label="Resumo do conteúdo">
          {telemetry.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value.endsWith('%') ? <>{value.slice(0, -1)}<small>%</small></> : value}</dd></div>)}
        </dl>

{actionError && (
          <AdminMotionSection>
            <div role="alert" className="gm-admin-alert flex items-center gap-3" data-tone="error">
              <AlertCircle className="h-5 w-5 shrink-0" />
              {actionError}
            </div>
          </AdminMotionSection>
        )}

<WorkspaceSections label="Organização do conteúdo" tabs={[{"id":"biblioteca","label":"Biblioteca","description":"Encontre um pack para organizar e editar suas frases.","icon":"folder","anchors":[]},{"id":"novo","label":"Criar pack","description":"Crie uma coleção com nome, nível e visibilidade.","icon":"book","anchors":[]},{"id":"importar","label":"Importar","description":"Importe arquivos ou texto e revise antes de salvar.","icon":"list","anchors":[]},{"id":"audio","label":"Áudio","description":"Escolha a voz e complete as pronúncias pendentes.","icon":"audio","anchors":[]}]} value={showImport ? "importar" : showNewPack ? "novo" : contentView} onValueChange={changeContentView}>
<div className="workspace-panel-stack"><div hidden={!!activePack}><AdminMotionSection>
          <PackLibraryOrganizer
        packs={packs}
        selectedPackId={selectedPack}
        onSelectPack={(packId) => setSelectedPack((current) => (current === packId ? null : packId))}
        onRefresh={loadPacks}
          />
        </AdminMotionSection></div>{activePack && (
          <AdminMotionSection><button type="button" className="workspace-back-button" onClick={() => setSelectedPack(null)}>← Voltar à biblioteca</button>
            <div ref={selectedPackDetailRef} className="gc-assign gc-tool gc-pack">
          <header className="gc-pack-head" data-editing={editingPack === activePack.id ? '' : undefined}>
            <span className="gc-pack-icon" aria-hidden="true"><Package size={20} strokeWidth={1.6} /></span>
              {editingPack === activePack.id ? (
                <div className="gc-pack-edit">
                  <input
                    value={packEditForm.name}
                    onChange={(e) => setPackEditForm({ ...packEditForm, name: e.target.value })}
                    className={fieldClass}
                    aria-label="Nome do pack" placeholder="Nome do pack"
                  />
                  <div className="gc-pack-edit-row">
                    <input
                      value={packEditForm.description}
                      onChange={(e) => setPackEditForm({ ...packEditForm, description: e.target.value })}
                      aria-label="Descrição do pack"
                      placeholder="Descrição"
                      className={fieldClass}
                    />
                    <select
                      value={packEditForm.level}
                      onChange={(e) => setPackEditForm({ ...packEditForm, level: e.target.value })}
                      aria-label="Nível do pack"
                      className={fieldClass}
                    >
                      {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((level) => <option key={level} value={level}>{level}</option>)}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="gc-pack-copy">
                  <h2 className="gm-h2">{activePack.name}</h2>
                  <ul className="gc-pack-facts" role="list">
                    <li>{activePack.level || 'Sem nível'}</li>
                    <li>{activePack.cards?.length || 0} {(activePack.cards?.length || 0) === 1 ? 'frase' : 'frases'}</li>
                  </ul>
                  {activePack.description && <p className="gc-pack-desc">{activePack.description}</p>}
                </div>
              )}
            <div className="gc-pack-actions">
              {editingPack === activePack.id ? (
                <>
                  <button type="button" onClick={() => handleUpdatePack(activePack.id)} className="g-pill">
                    Salvar
                  </button>
                  <button type="button" onClick={() => setEditingPack(null)} className="g-pill g-pill--ghost">
                    Cancelar
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setShowRegenerateTts(activePack.id)}
                    className="g-pill g-pill--ghost gc-pack-voices"
                    title="Refazer todas as vozes do pack"
                  >
                    <Mic size={16} strokeWidth={1.7} aria-hidden="true" />
                    Refazer vozes
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPack(activePack.id)
                      setPackEditForm({
                        name: activePack.name,
                        description: activePack.description || '',
                        level: activePack.level || 'B1',
                      })
                    }}
                    className="gc-tool-icon"
                    aria-label={`Editar pack ${activePack.name}`}
                  >
                    <Edit2 size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingDeleteAction({ type: 'pack', id: activePack.id, name: activePack.name })
                    }
                    className="gc-assign-icon-button"
                    aria-label={`Excluir pack ${activePack.name}`}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          </header>

          <form action={handleCreateCard} className="gc-pack-add">
            <input type="hidden" name="pack_id" value={activePack.id} />
            <div className="gc-pack-add-head">
              <span className="gc-assign-num" aria-hidden="true"><Plus size={16} strokeWidth={2} /></span>
              <h3 className="gc-assign-title">Adicionar frase</h3>
            </div>
            <div className="gc-pack-add-fields">
              <input name="en" aria-label="Frase em inglês" placeholder="Inglês" required className={fieldClass} />
              <input name="pt" aria-label="Tradução em português" placeholder="Tradução" required className={fieldClass} />
              <input
                name="accepted_translations"
                aria-label="Outras traduções aceitas"
                placeholder="Outras traduções aceitas, separadas por ;"
                className={fieldClass}
              />
              <button type="submit" disabled={isPending} className="g-pill">
                {isPending ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Plus size={16} strokeWidth={2} aria-hidden="true" />}
                Adicionar
              </button>
            </div>
          </form>

          <PackCardsOrganizer
            cards={activePack.cards || []}
            editingCardId={editingCard}
            editForm={editForm}
            onEditFormChange={setEditForm}
            onStartEdit={(card) => {
              setEditingCard(card.id)
              setEditForm({
                en: card.english_phrase || '',
                pt: card.portuguese_translation || '',
                acceptedTranslations: formatAcceptedTranslations(card.accepted_translations),
              })
            }}
            onCancelEdit={() => setEditingCard(null)}
            onSaveEdit={(cardId) => void handleUpdateCard(cardId)}
            onRegenerateTts={(cardId, phrase) => void regenerateSingleCardTts(cardId, phrase)}
            onDelete={(card) =>
              setPendingDeleteAction({
                type: 'card',
                id: card.id,
                name: card.english_phrase || card.en || 'card',
              })
            }
          />
            </div>
          </AdminMotionSection>
        )}</div>
<div className="workspace-panel-stack"><AdminMotionSection>
            <form onSubmit={handleCreatePack} className="gc-assign gc-tool">
          <div className="gm-admin-section-head">
            <p className="gm-eyebrow">Novo pack</p>
            <h2 className="gm-h2">Criar um <em>pack.</em></h2>
            <p className="gm-note">Dê um nome, escolha o nível e quem pode usar. As frases você adiciona depois, dentro do pack.</p>
          </div>
          <ol className="gc-assign-steps" role="list">
            <li className="gc-assign-step">
              <span className="gc-assign-num" aria-hidden="true"><Tag size={16} strokeWidth={1.75} /></span>
              <div className="gc-assign-body">
                <h3 className="gc-assign-title">Nome e nível</h3>
                <div className="gc-tool-pair">
                  <input name="name" aria-label="Nome do pack" placeholder="Nome do pack" required className={fieldClass} />
                  <select aria-label="Nível CEFR do pack" name="difficulty" className={fieldClass}>
                    <option value="">Nível CEFR</option>
                    <option value="A1">A1 · Iniciante</option>
                    <option value="A2">A2 · Básico</option>
                    <option value="B1">B1 · Intermediário</option>
                    <option value="B2">B2 · Intermediário superior</option>
                    <option value="C1">C1 · Avançado</option>
                    <option value="C2">C2 · Proficiente</option>
                  </select>
                </div>
                <input name="description" aria-label="Descrição do pack" placeholder="Descrição (opcional)" className={fieldClass} />
              </div>
            </li>
            <li className="gc-assign-step">
              <span className="gc-assign-num" aria-hidden="true"><Users size={16} strokeWidth={1.75} /></span>
              <fieldset className="gc-assign-body gc-assign-modes">
                <legend className="gc-assign-title">Quem pode usar</legend>
                <div className="gc-assign-mode-grid gc-tool-two" {...stagger({ variant: 'pop', delay: 80, step: 60 })}>
                  <label className="gc-assign-mode" data-on={newPackVisibility === 'public' || undefined}>
                    <input type="radio" name="visibility" value="public" checked={newPackVisibility === 'public'} onChange={() => setNewPackVisibility('public')} className="sr-only" />
                    <span className="gc-assign-mode-icon" aria-hidden="true"><Users size={18} strokeWidth={1.7} /></span>
                    <span className="gc-assign-mode-copy"><strong>Todos os membros</strong><small>Aparece no Blitz de todo mundo</small></span>
                    <span className="gc-assign-mode-check" aria-hidden="true"><Check size={12} strokeWidth={2.4} /></span>
                  </label>
                  <label className="gc-assign-mode" data-on={newPackVisibility === 'private' || undefined}>
                    <input type="radio" name="visibility" value="private" checked={newPackVisibility === 'private'} onChange={() => setNewPackVisibility('private')} className="sr-only" />
                    <span className="gc-assign-mode-icon" aria-hidden="true"><Lock size={18} strokeWidth={1.7} /></span>
                    <span className="gc-assign-mode-copy"><strong>Só você</strong><small>Fica privado no seu Blitz</small></span>
                    <span className="gc-assign-mode-check" aria-hidden="true"><Check size={12} strokeWidth={2.4} /></span>
                  </label>
                </div>
              </fieldset>
            </li>
          </ol>
          <div className="gm-actions gc-tool-actions">
            <button type="submit" disabled={isPending} className="g-pill">
              {isPending ? 'Criando…' : 'Criar pack'}<ArrowRight size={18} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => setShowNewPack(false)} className="gm-link">
              Cancelar
            </button>
          </div>
            </form>
          </AdminMotionSection></div>
<div className="workspace-panel-stack"><AdminMotionSection>
            <div className="gc-assign gc-tool">
          <div className="gm-admin-section-head">
            <p className="gm-eyebrow">Importação</p>
            <h2 className="gm-h2">Importar <em>frases.</em></h2>
            <p className="gm-note">Envie um arquivo ou cole as frases com a tradução ao lado. Você confere uma prévia antes de salvar.</p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".apkg,.json,.csv,.txt,application/json,text/csv,text/plain"
            className="hidden"
            onChange={handleImportFileSelection}
          />

          <ol className="gc-assign-steps" role="list">
            <li className="gc-assign-step">
              <span className="gc-assign-num" aria-hidden="true"><FileText size={16} strokeWidth={1.75} /></span>
              <div className="gc-assign-body">
                <h3 className="gc-assign-title">De onde vêm</h3>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={importLoading}
                  className="gc-drop"
                >
                  <span className="gc-drop-icon" aria-hidden="true">
                    {importLoading ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} strokeWidth={1.7} />}
                  </span>
                  <span className="gc-drop-copy">
                    <strong>{importLoading ? 'Lendo o arquivo…' : 'Escolher arquivo'}</strong>
                    <small>.apkg do Anki, .json, .csv ou .txt</small>
                  </span>
                  <ArrowRight className="gc-drop-arrow" size={16} aria-hidden="true" />
                </button>

                <p className="gc-tool-or"><span>ou cole as frases</span></p>
                <label htmlFor="admin-packs-import-text" className={fieldLabel}>Frases coladas</label>
                <textarea
                  id="admin-packs-import-text"
                  ref={textareaRef}
                  rows={6}
                  placeholder={`hello there | olá\nI am waiting here | estou esperando aqui`}
                  className={fieldClass}
                />
                <p className="gm-note">
                  Uma frase por linha, no formato <code>inglês | tradução</code>, <code>inglês, tradução</code> ou separadas por tabulação.
                </p>
                <button
                  type="button"
                  onClick={handleTextImport}
                  disabled={importLoading}
                  className="g-pill g-pill--ghost gc-tool-start"
                >
                  <FileText size={16} strokeWidth={1.7} aria-hidden="true" />
                  Ler texto colado
                </button>
              </div>
            </li>

            <li className="gc-assign-step">
              <span className="gc-assign-num" aria-hidden="true"><FolderOpen size={16} strokeWidth={1.75} /></span>
              <fieldset className="gc-assign-body gc-assign-modes">
                <legend className="gc-assign-title">Para onde vão</legend>
                <div className="gc-assign-mode-grid gc-tool-two" {...stagger({ variant: 'pop', delay: 80, step: 60 })}>
                  <label className="gc-assign-mode" data-on={importMode === 'new' || undefined}>
                    <input type="radio" name="import_mode" value="new" checked={importMode === 'new'} onChange={() => setImportMode('new')} className="sr-only" />
                    <span className="gc-assign-mode-icon" aria-hidden="true"><PackagePlus size={18} strokeWidth={1.7} /></span>
                    <span className="gc-assign-mode-copy"><strong>Criar novo pack</strong><small>Usa o nome e a descrição do arquivo</small></span>
                    <span className="gc-assign-mode-check" aria-hidden="true"><Check size={12} strokeWidth={2.4} /></span>
                  </label>
                  <label className="gc-assign-mode" data-on={importMode === 'existing' || undefined}>
                    <input
                      type="radio"
                      name="import_mode"
                      value="existing"
                      checked={importMode === 'existing'}
                      onChange={() => {
                        setImportMode('existing')
                        if (!selectedPackForImport && activePack) {
                          setSelectedPackForImport(activePack.id)
                        }
                      }}
                      className="sr-only"
                    />
                    <span className="gc-assign-mode-icon" aria-hidden="true"><ListPlus size={18} strokeWidth={1.7} /></span>
                    <span className="gc-assign-mode-copy"><strong>Pack que já existe</strong><small>Tira vazias e repetidas antes</small></span>
                    <span className="gc-assign-mode-check" aria-hidden="true"><Check size={12} strokeWidth={2.4} /></span>
                  </label>
                </div>

                {importMode === 'existing' && (
                  <div className="gc-tool-field gc-tool-sub">
                    <label htmlFor="admin-packs-field-1" className={fieldLabel}>Pack de destino</label>
                    <select id="admin-packs-field-1"
                      value={selectedPackForImport}
                      onChange={(e) => setSelectedPackForImport(e.target.value)}
                      className={fieldClass}
                    >
                      <option value="">Escolha um pack</option>
                      {packs.map((pack) => (
                        <option key={pack.id} value={pack.id}>
                          {pack.name} ({pack.cards?.length || 0} frases)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {importMode === 'new' && (
                  <div className="gc-tool-field gc-tool-sub">
                    <p className={fieldLabel}>Quem pode usar</p>
                    <div className="gc-assign-quick" role="group" aria-label="Quem pode usar o pack importado">
                      <button type="button" aria-pressed={importPackVisibility === 'public'} onClick={() => setImportPackVisibility('public')}>Todos os membros</button>
                      <button type="button" aria-pressed={importPackVisibility === 'private'} onClick={() => setImportPackVisibility('private')}>Só você</button>
                    </div>
                  </div>
                )}
              </fieldset>
            </li>

            <li className="gc-assign-step">
              <span className="gc-assign-num" aria-hidden="true"><AudioLines size={16} strokeWidth={1.75} /></span>
              <div className="gc-assign-body">
                <h3 className="gc-assign-title">Áudio</h3>
                <div className="gc-assign-timer" data-on={autoGenerateTts || undefined}>
                  <label className="gc-switch">
                    <input type="checkbox" role="switch" checked={autoGenerateTts} onChange={(e) => setAutoGenerateTts(e.target.checked)} />
                    <span className="gc-switch-track" aria-hidden="true"><span className="gc-switch-knob" /></span>
                    <span className="gc-switch-copy">
                      <strong>Gerar áudio depois de importar</strong>
                      <small>{autoGenerateTts ? 'Usa a voz escolhida na aba Áudio.' : 'As frases entram sem áudio.'}</small>
                    </span>
                  </label>
                </div>
              </div>
            </li>
          </ol>

          {importError && (
            <div role="alert" className="gm-admin-alert" data-tone="error">
              {importError}
            </div>
          )}

          {importPreview && importAnalysis && (
            <>
              <dl className="gm-stats gm-admin-stats gc-import-stats" aria-label="Resumo da prévia">
                <div><dt>Linhas lidas</dt><dd>{importAnalysis.totalInput}</dd></div>
                <div><dt>Válidas</dt><dd>{importAnalysis.validCount}</dd></div>
                <div><dt>Repetidas</dt><dd>{importAnalysis.duplicateWithinImportCount + importAnalysis.duplicateAgainstExistingCount}</dd></div>
                <div><dt>Vazias</dt><dd>{importAnalysis.emptyCount}</dd></div>
                <div><dt>Longas</dt><dd>{importAnalysis.longCardCount}</dd></div>
              </dl>

              {importAnalysis.validCards.length > 0 && (
                <div className="gc-tool-list">
                  <div className="gc-tool-list-head"><h3>Amostra</h3><span className="gm-head-meta">{Math.min(importAnalysis.validCards.length, 5)} primeiras</span></div>
                  <div className="gm-rows">
                    {importAnalysis.validCards.slice(0, 5).map((card, index) => (
                      <div key={`${card.en}-${card.pt}-${index}`} className="gm-row gm-row--plain gc-tool-row">
                        <div className="gm-row-copy">
                          <span className="gm-row-title">{card.en}</span>
                          <span className="gm-row-meta">{card.pt}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="gc-next gc-assign-summary">
                <span className="gc-next-label">Prévia da importação</span>
                <h2>
                  {importMode === 'existing'
                    ? <>Adicionar em <em>{selectedImportPack?.name || 'um pack'}</em></>
                    : <>Novo pack <em>{importPreview.name}</em></>}
                </h2>
                {importPreview.description && importMode === 'new' && <p className="gc-import-desc">{importPreview.description}</p>}
                <ul className="gc-assign-facts" role="list">
                  <li><FileText size={15} aria-hidden="true" />{importPreview.source}</li>
                  <li><CheckCircle2 size={15} aria-hidden="true" />{importAnalysis.validCount} {importAnalysis.validCount === 1 ? 'frase válida' : 'frases válidas'}</li>
                  {importMode === 'new' && <li><Users size={15} aria-hidden="true" />{importPackVisibility === 'public' ? 'Todos os membros' : 'Só você'}</li>}
                </ul>
                <div className="gm-actions">
                  <button
                    type="button"
                    onClick={confirmImport}
                    disabled={isPending || importLoading || importAnalysis.validCount === 0}
                    className="g-pill"
                  >
                    {isPending ? 'Salvando…' : importMode === 'existing' ? 'Adicionar frases' : 'Criar pack importado'}
                    <ArrowRight size={18} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={clearImportPreview}
                    disabled={isPending || importLoading}
                    className="gm-link"
                  >
                    Limpar prévia
                  </button>
                </div>
                <Sprout className="gc-next-leaf" strokeWidth={1} aria-hidden="true" />
              </div>
            </>
          )}
            </div>
          </AdminMotionSection></div>
<div className="workspace-panel-stack"><AdminMotionSection>
          <div className="gc-assign gc-tool">
        <div className="gm-admin-section-head">
          <p className="gm-eyebrow">Áudio</p>
          <h2 className="gm-h2">Voz das <em>frases.</em></h2>
          <p className="gm-note">A voz escolhida aqui é usada nas frases novas e nos áudios que estão faltando.</p>
        </div>

        <ol className="gc-assign-steps" role="list">
          <li className="gc-assign-step">
            <span className="gc-assign-num" aria-hidden="true"><Mic size={16} strokeWidth={1.75} /></span>
            <div className="gc-assign-body">
              <h3 className="gc-assign-title">Voz padrão</h3>
              <label htmlFor="admin-packs-voice" className={fieldLabel}>Voz dos áudios</label>
              <div className="gc-voice">
                <select
                  id="admin-packs-voice"
                  aria-label="Voz dos áudios"
                  value={selectedVoice}
                  onChange={(e) => setSelectedVoice(e.target.value)}
                  className={fieldClass}
                >
                  {VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handlePreviewVoice}
                  disabled={previewingVoice}
                  aria-label="Pré-visualizar voz"
                  className="gc-voice-play"
                >
                  {previewingVoice ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
                </button>
              </div>
            </div>
          </li>
        </ol>

        {missingAudioCount > 0 ? (
          <div className="gc-next gc-assign-summary">
            <span className="gc-next-label">Áudios pendentes</span>
            <h2>{missingAudioCount} {missingAudioCount === 1 ? 'frase' : 'frases'} <em>sem áudio.</em></h2>
            <ul className="gc-assign-facts" role="list">
              <li><Mic size={15} aria-hidden="true" />{VOICES.find((v) => v.id === selectedVoice)?.name}</li>
            </ul>
            <div className="gm-actions">
              <button type="button" onClick={generateAllMissingTts} disabled={ttsState?.active} className="g-pill">
                Gerar áudios<ArrowRight size={18} aria-hidden="true" />
              </button>
            </div>
            <Sprout className="gc-next-leaf" strokeWidth={1} aria-hidden="true" />
          </div>
        ) : (
          <div className="gm-empty gc-tool-empty">
            <CheckCircle2 size={18} aria-hidden="true" />
            <p>Todas as frases já têm áudio.<span>Quando entrar uma frase sem áudio, ela aparece aqui.</span></p>
          </div>
        )}
          </div>
        </AdminMotionSection></div>
</WorkspaceSections>

{ttsState?.active && (
          <ModalPortal
            closeOnBackdrop={false}
            className="fixed inset-0 z-[99999] flex min-h-[100dvh] items-center justify-center overflow-y-auto overscroll-contain bg-brand-dark/15 p-4 backdrop-blur-2xl"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="tts-progress-title"
              data-granola="dialog"
              className="gm-dialog gm-tts-dialog relative my-auto w-full max-w-sm"
            >
              <span className="gm-tts-spinner" aria-hidden="true"><Loader2 size={18} className="animate-spin" /></span>
              <h2 id="tts-progress-title" className="gm-dialog-title">Gerando <em>áudio.</em></h2>
              <p className="gm-dialog-copy">Deixe esta aba aberta até terminar.</p>
              {ttsState.currentPhrase && (
                <p className="gm-tts-phrase">“{ttsState.currentPhrase}”</p>
              )}
              <div
                className="gm-tts-meter"
                role="progressbar"
                aria-label="Progresso dos áudios"
                aria-valuemin={0}
                aria-valuemax={ttsState.totalCount}
                aria-valuenow={ttsState.currentCount}
              >
                <span style={{ transform: `scaleX(${ttsState.totalCount ? ttsState.currentCount / ttsState.totalCount : 0})` }} />
              </div>
              <p className="gm-tts-count">{ttsState.currentCount} de {ttsState.totalCount}</p>
            </div>
          </ModalPortal>
        )}

{showRegenerateTts && (
          <ModalPortal
            onClose={closeRegenerate}
            className="fixed inset-0 z-[99998] flex min-h-[100dvh] items-center justify-center overflow-y-auto overscroll-contain bg-brand-dark/15 p-4 backdrop-blur-2xl"
          >
            <div
              ref={regenerateModalRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="regenerate-tts-title"
              data-granola="dialog"
              className="gm-dialog relative my-auto w-full max-w-md"
            >
              <h2 id="regenerate-tts-title" className="gm-dialog-title">Refazer <em>vozes.</em></h2>
              <p className="gm-dialog-copy">
                Os áudios de todas as frases deste pack serão gerados de novo, no lugar dos atuais.
              </p>

              <label htmlFor="admin-packs-regenerate-voice" className="gm-tts-label">Voz</label>
              <div className="gm-tts-voice">
                <select
                  id="admin-packs-regenerate-voice"
                  value={regenerateVoice}
                  onChange={(e) => setRegenerateVoice(e.target.value)}
                >
                  {VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={(e) => handlePreviewVoice(e, regenerateVoice)}
                  disabled={previewingVoice}
                  aria-label="Pré-visualizar voz"
                  className="gm-tts-play"
                >
                  {previewingVoice ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
                </button>
              </div>

              <div className="gm-dialog-actions">
                <button type="button" onClick={closeRegenerate} className="g-pill g-pill--ghost g-pill--small">
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => regenerateAllTtsForPack(showRegenerateTts)}
                  className="g-pill g-pill--small g-pill--ink"
                >
                  <Mic size={16} strokeWidth={1.7} aria-hidden="true" /> Refazer vozes
                </button>
              </div>
            </div>
          </ModalPortal>
        )}

{pendingDeleteAction && (
          <ConfirmDialog
          surfaceClassName={styles.dialog}
          title={pendingDeleteAction.type === 'pack' ? 'Excluir pack' : 'Excluir card'}
          description={
            pendingDeleteAction.type === 'pack'
              ? `Isso apagará "${pendingDeleteAction.name}" e todos os cards do pack.`
              : `Excluir o card "${pendingDeleteAction.name}"?`
          }
          confirmLabel="Excluir"
          onCancel={() => setPendingDeleteAction(null)}
          onConfirm={() => {
            if (pendingDeleteAction.type === 'pack') {
              void handleDeletePack(pendingDeleteAction.id)
              return
            }
            void handleDeleteCard(pendingDeleteAction.id)
          }}
        />
        )}
    </div>
  )
}
