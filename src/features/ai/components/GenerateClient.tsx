'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Loader2, RotateCcw } from 'lucide-react'
import { previewDeckAction, saveDeckAction } from '@/app/ai-actions'
import { CEFR_LEVELS, type CefrLevel } from '@/features/ai/lib/deckGeneration'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import { VOICES } from '@/lib/voices'
import { stagger } from '@/lib/stagger'

const SUGGESTIONS = [
  'Inglês para Medicina',
  'Vocabulário de Marketing',
  'Atendimento ao cliente',
  'Entrevista de emprego',
  'Viagem para Londres',
  'Expressões idiomáticas',
]

function getActionErrorMessage(err: unknown, fallback: string) {
  if (!(err instanceof Error) || !err.message) return fallback

  if (err.message.includes('Server Components render')) {
    return fallback
  }

  return err.message
}

export default function GenerateClient() {
  const [topic, setTopic] = useState('')
  const [customPrompt, setCustomPrompt] = useState('')
  const [voice, setVoice] = useState<string>(VOICES[0].id)
  const [wordCount, setWordCount] = useState(10)
  const [level, setLevel] = useState<CefrLevel>('A2')
  const [packVisibility, setPackVisibility] = useState<'private' | 'public'>('public')

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const [step, setStep] = useState<'form' | 'preview'>('form')
  const [previewCards, setPreviewCards] = useState<{ en: string; pt: string }[]>([])

  const router = useRouter()
  const stepHeading = useRef<HTMLHeadingElement>(null)
  const previousStep = useRef(step)

  useEffect(() => {
    if (previousStep.current !== step) stepHeading.current?.focus()
    previousStep.current = step
  }, [step])
  const selectedVoice = VOICES.find((item) => item.id === voice) || VOICES[0]
  const selectedLevel = CEFR_LEVELS.find((item) => item.value === level) || CEFR_LEVELS[0]

  async function handlePreview(e?: React.FormEvent) {
    if (e) e.preventDefault()
    if (!topic.trim() || loading || saving) return

    setLoading(true)
    setError(null)
    setSuccess(false)

    try {
      const result = await previewDeckAction(topic, wordCount, customPrompt, level)
      if (result.success && result.cards) {
        setPreviewCards(result.cards)
        setStep('preview')
      } else if (!result.success) {
        setError(result.error)
      }
    } catch (err: unknown) {
      setError(getActionErrorMessage(err, 'Falha ao gerar a prévia. Tente novamente.'))
    } finally {
      setLoading(false)
    }
  }

  async function handleSave() {
    if (loading || saving) return
    setSaving(true)
    setError(null)

    try {
      const result = await saveDeckAction(topic, previewCards, voice, packVisibility, level)
      if (result.success) {
        setSuccess(true)
        setStep('form')
        setTopic('')
        setPreviewCards([])
        setPackVisibility('public')
      } else {
        setError(result.error)
      }
    } catch (err: unknown) {
      setError(getActionErrorMessage(err, 'Ocorreu um erro ao salvar o pack. Tente novamente.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {success && (
        <div className="gm-generate-done">
          <p role="status" className="gm-flash">Pack salvo com sucesso. A lição foi adicionada à sua rotina.</p>
          <button
            type="button"
            className="gm-link"
            onClick={() => router.push('/home', { transitionTypes: navForwardTransitionTypes })}
          >
            Ver lições <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      {step === 'form' ? (
        <section id="gerar" className="gm-generate" aria-labelledby="generate-title">
          <h2 id="generate-title" ref={stepHeading} tabIndex={-1} className="gm-h2">Novo pack</h2>
          <form onSubmit={handlePreview} className="gm-form">
            <div className="gm-field-group">
              <label className="gm-label" htmlFor="generate-topic">Tema ou contexto</label>
              <span className="gm-line gm-line--sm">
                <input
                  id="generate-topic"
                  type="text"
                  placeholder="entrevista de emprego para dev frontend"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  disabled={loading}
                  required
                />
              </span>
            </div>
            <div className="gm-field-group">
              <span className="gm-label" id="generate-suggestions">Sugestões de tema</span>
              <div className="gm-filter-chips" role="group" aria-labelledby="generate-suggestions" {...stagger({ variant: 'pop', delay: 260, step: 45 })}>
                {SUGGESTIONS.map((suggestion) => (
                  <button key={suggestion} type="button" onClick={() => setTopic(suggestion)} disabled={loading} aria-pressed={topic === suggestion}>
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
            <div className="gm-form-row gm-form-row--three">
              <div className="gm-field-group">
                <label className="gm-label" htmlFor="generate-level">Nível</label>
                <select id="generate-level" className="gm-field" value={level} onChange={(e) => setLevel(e.target.value as CefrLevel)} disabled={loading} aria-describedby="generate-level-hint">
                  {CEFR_LEVELS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <div className="gm-field-group">
                <label className="gm-label" htmlFor="generate-count">Frases</label>
                <input id="generate-count" className="gm-field" type="number" min="1" max="50" value={wordCount} onChange={(e) => setWordCount(parseInt(e.target.value) || 10)} disabled={loading} />
              </div>
              <div className="gm-field-group">
                <label className="gm-label" htmlFor="generate-voice">Voz do áudio</label>
                <select id="generate-voice" className="gm-field" value={voice} onChange={(e) => setVoice(e.target.value)} disabled={loading}>
                  {VOICES.map((v) => <option key={v.id} value={v.id}>{v.name} · {v.meta}</option>)}
                </select>
              </div>
            </div>
            <p id="generate-level-hint" className="gm-hint">{selectedLevel.hint}</p>
            <details className="gm-fold">
              <summary>Instruções e visibilidade</summary>
              <div className="gm-field-group">
                <label className="gm-label" htmlFor="generate-prompt">Instruções para a IA (opcional)</label>
                <textarea
                  id="generate-prompt"
                  className="gm-field"
                  placeholder="Ex: frases curtas e informais com gírias americanas."
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  disabled={loading}
                  rows={3}
                />
              </div>
              <fieldset className="gm-choices" disabled={loading}>
                <legend>Visibilidade</legend>
                <label className="gm-choice">
                  <input type="radio" name="packVisibility" value="private" checked={packVisibility === 'private'} onChange={() => setPackVisibility('private')} />
                  <span className="gm-choice-key" aria-hidden="true">A</span>
                  <span>Privado <small className="gm-choice-hint">Só você verá este pack no Blitz.</small></span>
                </label>
                <label className="gm-choice">
                  <input type="radio" name="packVisibility" value="public" checked={packVisibility === 'public'} onChange={() => setPackVisibility('public')} />
                  <span className="gm-choice-key" aria-hidden="true">B</span>
                  <span>Para todos <small className="gm-choice-hint">Todos os membros poderão usar no Blitz.</small></span>
                </label>
              </fieldset>
            </details>
            {error && <p className="gm-alert" role="alert">{error}</p>}
            <div className="gm-form-foot">
              <p className="gm-generate-summary">{level} · {wordCount} frases · {selectedVoice.name} · {packVisibility === 'public' ? 'para todos' : 'privado'}</p>
              <button type="submit" disabled={loading || !topic.trim()} className="g-pill">
                {loading ? <><Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Gerando prévia</> : <>Gerar prévia <ArrowRight size={17} aria-hidden="true" /></>}
              </button>
            </div>
            {loading && <p className="gm-note" role="status">Preparando as frases para revisão.</p>}
          </form>
        </section>
      ) : (
        <section className="gm-generate" aria-labelledby="generate-preview">
          <p className="gm-prompt-label">Prévia · {previewCards.length} frases · {selectedVoice.name} · {selectedVoice.meta}</p>
          <h2 id="generate-preview" ref={stepHeading} tabIndex={-1} className="gm-generate-topic">{topic}</h2>
          <div className="gm-actions">
            <button type="button" onClick={handleSave} disabled={loading || saving || !previewCards.length} className="g-pill">
              {saving ? 'Salvando pack' : 'Salvar pack'}
            </button>
            <button type="button" onClick={() => setStep('form')} disabled={loading || saving} className="gm-link">Ajustar</button>
            <button type="button" onClick={() => handlePreview()} disabled={loading || saving} className="gm-link">
              <RotateCcw size={15} aria-hidden="true" /> Refazer
            </button>
          </div>
          {loading && <p className="gm-note" role="status">Gerando outra prévia.</p>}
          {saving && <p className="gm-note" role="status">Salvando as frases do pack.</p>}
          {error && <p className="gm-alert" role="alert">{error}</p>}
          {previewCards.length ? (
            <ol className="gm-rows gm-generate-list" {...stagger({ delay: 160, step: 55 })}>
              {previewCards.map((card, index) => (
                <li key={`${card.en}-${index}`} className="gm-row gm-row--sample">
                  <span className="gm-row-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                  <span className="gm-row-copy">
                    <span className="gm-row-title" lang="en">{card.en}</span>
                    <span className="gm-row-meta">{card.pt}</span>
                  </span>
                </li>
              ))}
            </ol>
          ) : <p className="gm-note">A prévia veio sem frases. Use Refazer ou ajuste a configuração.</p>}
        </section>
      )}
    </>
  )
}
