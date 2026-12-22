'use client'
import { VOICES, TTS_DEFAULT_VOICE } from '@/lib/voices'
import { WELCOME_TEXT } from '@/lib/audioRoles'
import { hasCardAudio } from '@/lib/staticAudio'
import DataLoadState from '@/components/ui/DataLoadState'

import WorkspaceSections from '@/components/ui/WorkspaceSections'
import { useState, useEffect, useTransition, useRef, useMemo, type CSSProperties } from 'react'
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
import '@/features/home/components/week-grove.css'
import AdminHeader from '@/features/admin/components/AdminHeader'
import AdminScene from '@/features/admin/motion/AdminScene'
import { Choice, Step, VoiceChoices } from '@/features/admin/components/AdminForm'
import ClientLoading from '@/components/loading/ClientLoading'
import Display from '@/components/ui/Display'
import { TenLeaves } from '@/features/home/components/WeekGrove'
import { ArrowLeft, ArrowRight, AudioLines, CircleAlert, FileText, FolderOpen, ListPlus, Loader2, Lock, Mic, PackagePlus, Pencil, Plus, Tag, Trash2, Upload, Users } from 'lucide-react'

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
  // What went wrong is written at the top of the page; the form that caused it can be a screen below.
  const errorRef = useRef<HTMLParagraphElement>(null)
  useEffect(() => { if (actionError) errorRef.current?.scrollIntoView({ block: 'start' }) }, [actionError])
  const [showRegenerateTts, setShowRegenerateTts] = useState<string | null>(null)
  const [pendingDeleteAction, setPendingDeleteAction] = useState<PendingDeleteAction | null>(null)
  const [regenerateVoice, setRegenerateVoice] = useState<string>(TTS_DEFAULT_VOICE)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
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

  // A pack opens as a page of its own, from the top; going back returns to the same place in the library.
  const librarySpot = useRef(0)
  const packIsOpen = Boolean(activePack) && !showImport && !showNewPack && contentView === 'biblioteca'
  function openPack(packId: string) {
    librarySpot.current = window.scrollY
    setSelectedPack(packId)
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  }
  function closePack() {
    setSelectedPack(null)
    setEditingPack(null)
    setEditingCard(null)
    requestAnimationFrame(() => window.scrollTo({ top: librarySpot.current, behavior: 'instant' }))
  }

  useEffect(() => {
    if (ttsState?.active) {
      document.body.style.overflow = 'hidden'
      return () => { document.body.style.overflow = '' }
    }
  }, [ttsState?.active])

  // One run of voices at a time: a second tap before the window opens would pay for every phrase twice.
  const voicesRunning = useRef(false)
  async function runVoices<T>(run: () => Promise<T>) {
    if (voicesRunning.current) return
    voicesRunning.current = true
    try { return await run() } finally { voicesRunning.current = false }
  }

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
	          setNewPackVisibility('public')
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

  function handleCreateCard(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    startTransition(async () => {
      setActionError(null)
      try {
	        const result = await createCard(formData)
	        if (result?.success) {
	          loadPacks()
	          form.reset()
	          notify.success('Frase adicionada.')
	          return
	        }
	        notify.error('Verifique os campos')
	        setActionError(result?.error || 'Não foi possível adicionar a frase.')
	      } catch (error) {
	        notify.error('Verifique os campos')
	        setActionError('Erro ao adicionar frase: ' + (error instanceof Error ? error.message : 'Erro desconhecido'))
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
	        setActionError('Erro ao excluir frase: ' + (error instanceof Error ? error.message : 'Erro desconhecido'))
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
	        setActionError(result?.error || 'Não foi possível atualizar a frase.')
	      } catch (error) {
	        notify.error('Verifique os campos')
	        setActionError('Erro ao atualizar frase: ' + (error instanceof Error ? error.message : 'Erro desconhecido'))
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
	            if (autoGenerateTts) await runVoices(() => generateTtsForPack(result.packId!))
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
	            if (autoGenerateTts) await runVoices(() => generateTtsForPack(result.packId!))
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
  const audioHealth = totalCards > 0 ? Math.round(((totalCards - missingAudioCount) / totalCards) * 100) : 100
  const voiceName = VOICES.find((voice) => voice.id === selectedVoice)?.name
  const phrases = (count: number) => `${count.toLocaleString('pt-BR')} ${count === 1 ? 'frase' : 'frases'}`

  if (loadingPacks && packs.length === 0) return <ClientLoading label="Abrindo o conteúdo" />
  if (packsLoadError && packs.length === 0) return <DataLoadState title="Conteúdo" loading={false} onRetry={() => void loadPacks()} />

  return (
    <div className="gm gm--wide ka" data-granola="admin" data-pack-open={packIsOpen || undefined}>
      <AdminHeader area="Conteúdo" title="Tudo que eles" mark="praticam." description="Os packs do curso, as frases de cada um e a voz que lê tudo isso.">
        <button
          type="button"
          onClick={() => { cancelFileImport(); setShowImport(false); setShowNewPack(!showNewPack) }}
          data-testid="open-new-pack"
          className="g-pill"
        >
          <PackagePlus size={18} strokeWidth={1.75} aria-hidden="true" />
          {showNewPack ? 'Fechar novo pack' : 'Criar pack'}
        </button>
        <button type="button" onClick={handleToggleImportPanel} className="gm-link">
          {showImport ? 'Fechar importação' : 'Importar frases'}
        </button>
      </AdminHeader>

      <dl className="gm-stats ka-stats" aria-label="Resumo do conteúdo">
        <div><dt>Packs</dt><dd>{packs.length.toLocaleString('pt-BR')}</dd></div>
        <div><dt>Frases</dt><dd>{totalCards.toLocaleString('pt-BR')}</dd></div>
        <div><dt>Packs públicos</dt><dd>{publicPackCount.toLocaleString('pt-BR')}</dd></div>
        <div><dt>Frases com áudio</dt><dd>{totalCards ? <>{audioHealth}<small>%</small></> : '—'}</dd></div>
      </dl>

      {actionError && <p ref={errorRef} role="alert" className="ka-alert ka-anchor"><CircleAlert size={18} aria-hidden="true" />{actionError}</p>}

      <WorkspaceSections
        label="Organização do conteúdo"
        tabs={[
          { id: 'biblioteca', label: 'Biblioteca', description: '', icon: 'folder', anchors: [] },
          { id: 'novo', label: 'Criar pack', description: '', icon: 'book', anchors: [] },
          { id: 'importar', label: 'Importar', description: '', icon: 'list', anchors: [] },
          { id: 'audio', label: 'Áudio', description: '', icon: 'audio', anchors: [] },
        ]}
        value={showImport ? 'importar' : showNewPack ? 'novo' : contentView}
        onValueChange={changeContentView}
      >
        <div>
          <div hidden={!!activePack}>
            <PackLibraryOrganizer packs={packs} selectedPackId={selectedPack} onSelectPack={openPack} onRefresh={loadPacks} />
          </div>
          {activePack && (
            <div className="ka-pack">
              <button type="button" className="gm-back" onClick={closePack}><ArrowLeft size={16} aria-hidden="true" />Voltar à biblioteca</button>
              <header className="ka-pack-head">
                {editingPack === activePack.id ? (
                  <form className="ka-form" onSubmit={(event) => { event.preventDefault(); void handleUpdatePack(activePack.id) }}>
                    <div className="ka-field">
                      <label htmlFor="pack-name" className="gm-label">Nome do pack</label>
                      <input id="pack-name" value={packEditForm.name} onChange={(e) => setPackEditForm({ ...packEditForm, name: e.target.value })} required minLength={3} className="gm-field" />
                    </div>
                    <div className="ka-pair ka-pair--narrow">
                      <div className="ka-field">
                        <label htmlFor="pack-description" className="gm-label">Descrição do pack</label>
                        <input id="pack-description" value={packEditForm.description} onChange={(e) => setPackEditForm({ ...packEditForm, description: e.target.value })} className="gm-field" />
                      </div>
                      <div className="ka-field">
                        <label htmlFor="pack-level" className="gm-label">Nível</label>
                        <select id="pack-level" value={packEditForm.level} onChange={(e) => setPackEditForm({ ...packEditForm, level: e.target.value })} className="gm-field">
                          {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((level) => <option key={level} value={level}>{level}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="gm-actions">
                      <button type="submit" disabled={isPending} className="g-pill">{isPending ? 'Salvando…' : 'Salvar'}</button>
                      <button type="button" onClick={() => setEditingPack(null)} className="gm-link">Cancelar</button>
                    </div>
                  </form>
                ) : (
                  <>
                    <p className="gm-eyebrow">{[activePack.level || 'Sem nível', activePack.is_public ? 'Público' : 'Privado'].join(' · ')}</p>
                    <Display as="h2" className="gm-display--md ka-name">{activePack.name}</Display>
                    <p className="gm-sub">{[activePack.description?.trim().replace(/[.]?$/, '.'), `${phrases(activePack.cards?.length || 0)}.`].filter(Boolean).join(' ')}</p>
                    <div className="gm-actions">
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
                        className="gm-link"
                        aria-label={`Editar pack ${activePack.name}`}
                      >
                        <Pencil size={16} strokeWidth={1.75} aria-hidden="true" />Editar
                      </button>
                      <button type="button" onClick={() => setShowRegenerateTts(activePack.id)} className="gm-link" title="Refazer todas as vozes do pack">
                        <Mic size={16} strokeWidth={1.75} aria-hidden="true" />Refazer vozes
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteAction({ type: 'pack', id: activePack.id, name: activePack.name })}
                        className="gm-link ka-danger"
                        aria-label={`Excluir pack ${activePack.name}`}
                      >
                        <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />Excluir
                      </button>
                    </div>
                  </>
                )}
              </header>

              <form onSubmit={handleCreateCard} className="ka-add" aria-labelledby="add-phrase-title">
                <input type="hidden" name="pack_id" value={activePack.id} />
                <h3 id="add-phrase-title" className="k-title k-title--sm">Nova <em>frase.</em></h3>
                <div className="ka-pair">
                  <div className="ka-field">
                    <label htmlFor="new-phrase-en" className="gm-label">Em inglês</label>
                    <input id="new-phrase-en" name="en" lang="en" placeholder="I am waiting here" required className="gm-field" />
                  </div>
                  <div className="ka-field">
                    <label htmlFor="new-phrase-pt" className="gm-label">Tradução</label>
                    <input id="new-phrase-pt" name="pt" placeholder="Estou esperando aqui" required className="gm-field" />
                  </div>
                </div>
                <div className="ka-field">
                  <label htmlFor="new-phrase-more" className="gm-label">Outras traduções aceitas <small>opcional</small></label>
                  <input id="new-phrase-more" name="accepted_translations" placeholder="Separadas por ;" className="gm-field" />
                </div>
                <button type="submit" disabled={isPending} className="g-pill">
                  {isPending ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
                  Adicionar frase
                </button>
              </form>

              <PackCardsOrganizer
                key={activePack.id}
                cards={activePack.cards || []}
                editingCardId={editingCard}
                saving={isPending}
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
                onRegenerateTts={(cardId, phrase) => void runVoices(() => regenerateSingleCardTts(cardId, phrase))}
                onDelete={(card) =>
                  setPendingDeleteAction({
                    type: 'card',
                    id: card.id,
                    name: card.english_phrase || card.en || 'card',
                  })
                }
              />
            </div>
          )}
        </div>

        <form onSubmit={handleCreatePack} className="ka-tool">
          <h2 className="k-title k-title--sm">Criar um <em>pack.</em></h2>
          <p className="k-line">Nome, nível e quem pode usar. As frases entram depois, dentro dele.</p>
          <ol className="ka-steps">
            <Step icon={Tag} title="Nome e nível">
              <div className="ka-pair ka-pair--narrow">
                <div className="ka-field">
                  <label htmlFor="create-pack-name" className="gm-label">Nome do pack</label>
                  <input id="create-pack-name" name="name" placeholder="No aeroporto" required minLength={3} className="gm-field" />
                </div>
                <div className="ka-field">
                  <label htmlFor="create-pack-level" className="gm-label">Nível</label>
                  <select id="create-pack-level" name="difficulty" required className="gm-field">
                    <option value="">Escolha</option>
                    <option value="A1">A1 · Iniciante</option>
                    <option value="A2">A2 · Básico</option>
                    <option value="B1">B1 · Intermediário</option>
                    <option value="B2">B2 · Intermediário superior</option>
                    <option value="C1">C1 · Avançado</option>
                    <option value="C2">C2 · Proficiente</option>
                  </select>
                </div>
              </div>
              <div className="ka-field">
                <label htmlFor="create-pack-description" className="gm-label">Descrição <small>opcional</small></label>
                <input id="create-pack-description" name="description" placeholder="Do check-in ao portão de embarque" className="gm-field" />
              </div>
            </Step>
            <Step icon={Users} title="Quem pode usar">
              <div className="ka-choices" role="radiogroup" aria-label="Quem pode usar">
                <Choice name="visibility" value="public" icon={Users} title="Todos os membros" note="Aparece no Blitz de todo mundo" checked={newPackVisibility === 'public'} onChoose={() => setNewPackVisibility('public')} />
                <Choice name="visibility" value="private" icon={Lock} title="Só você" note="Fica privado no seu Blitz" checked={newPackVisibility === 'private'} onChoose={() => setNewPackVisibility('private')} />
              </div>
            </Step>
          </ol>
          <div className="gm-actions">
            <button type="submit" disabled={isPending} className="g-pill">
              {isPending ? 'Criando…' : 'Criar pack'}<ArrowRight size={18} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => setShowNewPack(false)} className="gm-link">Cancelar</button>
          </div>
        </form>

        <div className="ka-tool">
          <h2 className="k-title k-title--sm">Importar <em>frases.</em></h2>
          <p className="k-line">Mande um arquivo ou cole as frases com a tradução ao lado. Você confere tudo antes de salvar.</p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".apkg,.json,.csv,.txt,application/json,text/csv,text/plain"
            className="hidden"
            onChange={handleImportFileSelection}
          />
          <ol className="ka-steps">
            <Step icon={FileText} title="De onde vêm">
              <button type="button" onClick={() => fileInputRef.current?.click()} disabled={importLoading} className="ka-drop">
                {importLoading ? <Loader2 size={22} className="animate-spin" aria-hidden="true" /> : <Upload size={22} strokeWidth={1.6} aria-hidden="true" />}
                <span><strong>{importLoading ? 'Lendo o arquivo…' : 'Escolher arquivo'}</strong><small>.apkg do Anki, .json, .csv ou .txt</small></span>
              </button>
              <div className="ka-field">
                <label htmlFor="admin-packs-import-text" className="gm-label">Ou cole as frases aqui</label>
                <textarea
                  id="admin-packs-import-text"
                  ref={textareaRef}
                  rows={5}
                  placeholder={`hello there | olá\nI am waiting here | estou esperando aqui`}
                  className="gm-field"
                />
                <p className="ka-hint">Uma por linha: <code>inglês | tradução</code>, <code>inglês, tradução</code> ou separadas por tabulação.</p>
              </div>
              <button type="button" onClick={handleTextImport} disabled={importLoading} className="g-pill g-pill--ghost g-pill--small">Ler texto colado</button>
            </Step>

            <Step icon={FolderOpen} title="Para onde vão">
              <div className="ka-choices" role="radiogroup" aria-label="Para onde vão as frases">
                <Choice name="import_mode" value="new" icon={PackagePlus} title="Criar novo pack" note="Usa o nome e a descrição do arquivo" checked={importMode === 'new'} onChoose={() => setImportMode('new')} />
                <Choice
                  name="import_mode" value="existing" icon={ListPlus} title="Pack que já existe" note="Tira vazias e repetidas antes" checked={importMode === 'existing'}
                  onChoose={() => {
                    setImportMode('existing')
                    if (!selectedPackForImport && activePack) setSelectedPackForImport(activePack.id)
                  }}
                />
              </div>
              {importMode === 'existing' ? (
                <div className="ka-field ka-reveal">
                  <label htmlFor="admin-packs-field-1" className="gm-label">Pack de destino</label>
                  <select id="admin-packs-field-1" value={selectedPackForImport} onChange={(e) => setSelectedPackForImport(e.target.value)} className="gm-field">
                    <option value="">Escolha um pack</option>
                    {packs.map((pack) => <option key={pack.id} value={pack.id}>{pack.name} ({phrases(pack.cards?.length || 0)})</option>)}
                  </select>
                </div>
              ) : (
                <div className="ka-field ka-reveal">
                  <p className="gm-label">Quem pode usar</p>
                  <div className="ka-quick" role="group" aria-label="Quem pode usar o pack importado">
                    <button type="button" aria-pressed={importPackVisibility === 'public'} onClick={() => setImportPackVisibility('public')}>Todos os membros</button>
                    <button type="button" aria-pressed={importPackVisibility === 'private'} onClick={() => setImportPackVisibility('private')}>Só você</button>
                  </div>
                </div>
              )}
            </Step>

            <Step icon={AudioLines} title="Áudio">
              <label className="ka-switch">
                <span><strong>Gerar áudio depois de importar</strong><small>{autoGenerateTts ? `Com a voz ${voiceName}, escolhida na aba Áudio.` : 'As frases entram sem áudio.'}</small></span>
                <input type="checkbox" role="switch" checked={autoGenerateTts} onChange={(e) => setAutoGenerateTts(e.target.checked)} className="sr-only" />
                <span className="ka-switch-track" aria-hidden="true"><span className="ka-switch-thumb" data-elastic-thumb /></span>
              </label>
            </Step>
          </ol>

          {importError && <p role="alert" className="ka-alert"><CircleAlert size={18} aria-hidden="true" />{importError}</p>}

          {importPreview && importAnalysis && (
            <AdminScene key={`${importPreview.source}-${importPreview.name}-${importPreview.cards.length}`} play="panel">
              <section className="k-scene ka-preview" data-tone="lime" aria-labelledby="preview-title">
                <h3 id="preview-title" className="k-title k-title--sm" data-part>
                  {importMode === 'existing' ? <>Vão para <em>{selectedImportPack?.name || 'um pack'}</em></> : <>Novo pack <em>{importPreview.name}</em></>}
                </h3>
                <p className="k-line" data-part>{[
                  `${phrases(importAnalysis.validCount)} ${importAnalysis.validCount === 1 ? 'pronta' : 'prontas'}`,
                  importMode === 'new' ? importPackVisibility === 'public' ? 'para todos os membros' : 'só para você' : null,
                ].filter(Boolean).join(', ')}.{importPreview.description && importMode === 'new' ? ` ${importPreview.description}` : ''}</p>
                <dl className="ka-preview-facts" aria-label="Resumo da prévia" data-part>
                  <div><dt>Linhas lidas</dt><dd>{importAnalysis.totalInput}</dd></div>
                  <div><dt>Repetidas</dt><dd>{importAnalysis.duplicateWithinImportCount + importAnalysis.duplicateAgainstExistingCount}</dd></div>
                  <div><dt>Vazias</dt><dd>{importAnalysis.emptyCount}</dd></div>
                  <div><dt>Longas</dt><dd>{importAnalysis.longCardCount}</dd></div>
                </dl>
                {importAnalysis.validCards.length > 0 && (
                  <ul className="ka-sample" aria-label="Amostra das primeiras frases" data-part>
                    {importAnalysis.validCards.slice(0, 5).map((card, index) => (
                      <li key={`${card.en}-${card.pt}-${index}`}><span lang="en">{card.en}</span><small>{card.pt}</small></li>
                    ))}
                  </ul>
                )}
                <div className="gm-actions" data-part>
                  <button type="button" onClick={confirmImport} disabled={isPending || importLoading || importAnalysis.validCount === 0} className="g-pill">
                    {isPending ? 'Salvando…' : importMode === 'existing' ? 'Adicionar frases' : 'Criar pack importado'}<ArrowRight size={18} aria-hidden="true" />
                  </button>
                  <button type="button" onClick={clearImportPreview} disabled={isPending || importLoading} className="gm-link">Limpar prévia</button>
                </div>
              </section>
            </AdminScene>
          )}
        </div>

        <div className="ka-tool">
          <h2 className="k-title k-title--sm">A voz <em>das frases.</em></h2>
          <p className="k-line">{missingAudioCount > 0
            ? `${phrases(totalCards - missingAudioCount)} já ${totalCards - missingAudioCount === 1 ? 'tem' : 'têm'} áudio. ${missingAudioCount === 1 ? 'Falta 1' : `Faltam ${missingAudioCount.toLocaleString('pt-BR')}`}.`
            : 'Todas as frases já têm áudio. Quando entrar uma sem, ela aparece aqui.'}</p>
          <div className="ka-health" role="img" aria-label={`${audioHealth}% das frases com áudio`}><TenLeaves filled={Math.round(audioHealth / 10)} /></div>

          <VoiceChoices name="default-voice" value={selectedVoice} previewing={previewingVoice} onChange={setSelectedVoice} onPreview={handlePreviewVoice} />
          <p className="ka-hint">Vale para as frases novas e para os áudios que faltam.</p>

          {missingAudioCount > 0 && (
            <div className="gm-actions">
              <button type="button" onClick={() => void runVoices(generateAllMissingTts)} disabled={ttsState?.active} className="g-pill">
                Gerar {missingAudioCount === 1 ? '1 áudio' : `${missingAudioCount.toLocaleString('pt-BR')} áudios`}<ArrowRight size={18} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </WorkspaceSections>

      {ttsState?.active && (
        <ModalPortal
          closeOnBackdrop={false}
          className="fixed inset-0 z-[99999] flex min-h-[100dvh] items-center justify-center overflow-y-auto overscroll-contain bg-brand-dark/15 p-4 backdrop-blur-2xl"
        >
          <div role="dialog" aria-modal="true" aria-labelledby="tts-progress-title" data-granola="dialog" className="gm-dialog ka-dialog relative my-auto w-full max-w-sm">
            <span className="ka-wave" aria-hidden="true">{Array.from({ length: 9 }, (_, index) => <i key={index} style={{ '--i': index } as CSSProperties} />)}</span>
            <h2 id="tts-progress-title" className="gm-dialog-title">Gerando <em>áudio.</em></h2>
            <p className="gm-dialog-copy">Deixe esta aba aberta até terminar.</p>
            {ttsState.currentPhrase && <p key={ttsState.currentPhrase} className="ka-reading" lang="en">{ttsState.currentPhrase}</p>}
            <div
              className="ka-progress"
              role="progressbar"
              aria-label="Progresso dos áudios"
              aria-valuemin={0}
              aria-valuemax={ttsState.totalCount}
              aria-valuenow={ttsState.currentCount}
            >
              <span style={{ transform: `scaleX(${ttsState.totalCount ? ttsState.currentCount / ttsState.totalCount : 0})` }} />
            </div>
            <p className="ka-hint">{ttsState.currentCount} de {ttsState.totalCount}{ttsState.failedCount > 0 ? ` · ${ttsState.failedCount} sem resposta` : ''}</p>
          </div>
        </ModalPortal>
      )}

      {showRegenerateTts && (
        <ModalPortal
          onClose={closeRegenerate}
          className="fixed inset-0 z-[99998] flex min-h-[100dvh] items-center justify-center overflow-y-auto overscroll-contain bg-brand-dark/15 p-4 backdrop-blur-2xl"
        >
          <div ref={regenerateModalRef} role="dialog" aria-modal="true" aria-labelledby="regenerate-tts-title" data-granola="dialog" className="gm-dialog ka-dialog relative my-auto w-full max-w-md">
            <h2 id="regenerate-tts-title" className="gm-dialog-title">Refazer <em>vozes.</em></h2>
            <p className="gm-dialog-copy">Os áudios de todas as frases deste pack serão gerados de novo, no lugar dos atuais.</p>
            <VoiceChoices name="regenerate-voice" value={regenerateVoice} previewing={previewingVoice} onChange={setRegenerateVoice} onPreview={handlePreviewVoice} />
            <div className="gm-dialog-actions">
              <button type="button" onClick={closeRegenerate} className="g-pill g-pill--ghost g-pill--small">Cancelar</button>
              <button type="button" onClick={() => void runVoices(() => regenerateAllTtsForPack(showRegenerateTts))} className="g-pill g-pill--small">Refazer vozes</button>
            </div>
          </div>
        </ModalPortal>
      )}

      {pendingDeleteAction && (
        <ConfirmDialog
          title={pendingDeleteAction.type === 'pack' ? 'Excluir pack' : 'Excluir frase'}
          description={
            pendingDeleteAction.type === 'pack'
              ? `Isso apagará "${pendingDeleteAction.name}" e todas as frases dele.`
              : `Excluir a frase "${pendingDeleteAction.name}"?`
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
