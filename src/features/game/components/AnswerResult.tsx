'use client'

import type { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import type { PhraseMark, SpokenVerdict } from '@/features/game/lib/spokenForm'
import { AnswerActions, AnswerFrame, PhrasePanel, type AnswerCue, type AnswerLang } from './AnswerPanel'

/** O resultado do que foi escrito (Escrita e Escuta), na mesma peça da fala: a frase mostra o que faltou e só há um caminho. */
export default function AnswerResult({ tone, right, verdict, cue, title, text, marks, lang = 'en', meaning, audio, given, note, onNext }: {
  tone: 'listening' | 'writing'
  right: boolean
  verdict: SpokenVerdict
  cue?: AnswerCue
  title: ReactNode
  text: string
  /** Sem marcas, a frase aparece inteira: a tradução livre não tem correção palavra a palavra. */
  marks?: PhraseMark[]
  lang?: AnswerLang
  meaning?: string
  audio?: ReactNode
  /** O que a pessoa escreveu, quando não era isso. */
  given?: string
  note: string
  onNext: () => void
}) {
  return (
    <AnswerFrame tone={tone} view={right ? 'right' : 'wrong'} verdict={verdict} cue={cue}>
      <PhrasePanel
        title={title}
        titleKey={verdict}
        text={text}
        marks={marks ?? text.trim().split(/\s+/).map((word) => ({ text: word, heard: true }))}
        lang={lang}
        translation={meaning}
        said={given ? { label: 'Você escreveu', text: given } : undefined}
      >
        {audio}
      </PhrasePanel>
      <AnswerActions note={note}>
        <button type="button" onClick={onNext} className="g-pill">Continuar <ArrowRight size={18} aria-hidden="true" /></button>
      </AnswerActions>
    </AnswerFrame>
  )
}
