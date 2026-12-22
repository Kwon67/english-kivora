'use client'

import './speech.css'
import { useEffect, useRef, type CSSProperties, type ReactNode, type Ref } from 'react'
import Display from '@/components/ui/Display'
import { feedback } from '@/lib/feedback'
import { whenMicRests } from '@/lib/sound/player'
import type { PhraseMark, SpokenVerdict } from '@/features/game/lib/spokenForm'

/**
 * O resultado de um exercício de frase: título com a palavra marcada, um painel onde a própria frase mostra o que faltou,
 * uma linha de explicação e os botões. Nasceu na fala e serve a qualquer exercício em que a resposta é a frase em inglês:
 * `judgeSpoken(frase, resposta)` (lib/spokenForm) devolve o veredito e as marcas prontas. Quem usa precisa estar
 * dentro de `.gm-exercises` (lições e revisão) ou de `.blitz-round`.
 */

export type AnswerView = 'ask' | 'opening' | 'listening' | 'checking' | 'right' | 'wrong'

/** A frase é em inglês; só na tradução para o português ela muda de língua. */
export type AnswerLang = 'en' | 'pt-BR'

/** Frases compridas usam letra menor, para a frase e os botões caberem juntos no celular. */
export const isLongPhrase = (text: string) => text.length > 56

const MIC_CLOSE_WAIT_MS = 1_400

export type AnswerCue = 'right' | 'almost' | 'wrong'

/** Toca a resposta quando ela aparece: o som e o movimento nascem no painel da frase (lib/feedback). */
export function AnswerFrame({ tone, view, verdict, cue, children }: {
  tone: 'speaking' | 'listening' | 'writing'
  view: AnswerView
  verdict?: SpokenVerdict
  /** Quando o veredito sozinho não diz se foi quase ou errado. */
  cue?: AnswerCue
  children: ReactNode
}) {
  const frame = useRef<HTMLDivElement>(null)
  const outcome = view === 'right' ? 'right' : view === 'wrong' ? cue ?? (verdict === 'other' ? 'wrong' : 'almost') : null
  useEffect(() => {
    if (!outcome) return
    // Na fala o veredito aparece antes de o microfone fechar. O som e o movimento esperam juntos; se ele demorar, vai só o movimento.
    return whenMicRests(() => {
      const panel = frame.current?.querySelector('.speech-listen')
      if (outcome === 'right') feedback.success(panel)
      else if (outcome === 'almost') feedback.almost(panel)
      else feedback.error(panel, { next: frame.current?.querySelector('.speech-actions .g-pill') })
    }, MIC_CLOSE_WAIT_MS)
  }, [outcome])

  return (
    <div ref={frame} data-tone={tone} data-speech={view} data-verdict={verdict} className="exercise-prompt speech speech--practice mx-auto w-full max-w-[760px]">
      {children}
    </div>
  )
}

function MarkedPhrase({ marks, text, lang }: { marks: PhraseMark[]; text: string; lang: AnswerLang }) {
  return (
    <p className="speech-phrase-en" lang={lang} aria-label={text}>
      {marks.map((mark, index) => {
        const [from, to] = mark.gap ?? [0, 0]
        const pieces = mark.gap
          ? [{ text: mark.text.slice(0, from), heard: true }, { text: mark.text.slice(from, to), heard: false }, { text: mark.text.slice(to), heard: true }]
          : [{ text: mark.text, heard: mark.heard }]
        return (
          <span key={index} aria-hidden="true">
            <span className="speech-word" style={{ '--w': index } as CSSProperties}>
              {pieces.filter((piece) => piece.text).map((piece, part) => <span key={part} className="speech-bit" data-heard={piece.heard || undefined}>{piece.text}</span>)}
            </span>{' '}
          </span>
        )
      })}
    </p>
  )
}

export function PhrasePanel({ ref, title, titleKey, text, marks, lang = 'en', translation, said, children }: {
  ref?: Ref<HTMLDivElement>
  title: ReactNode
  /** Muda quando o título muda, para as palavras subirem de novo. */
  titleKey: string
  text: string
  marks: PhraseMark[]
  lang?: AnswerLang
  translation?: string | null
  /** O que a pessoa respondeu, embaixo da frase: "Eu ouvi", "Você escreveu". */
  said?: { label: string; text: string }
  /** O botão de áudio. */
  children?: ReactNode
}) {
  return (
    <div className="speech-instructions">
      <Display as="h2" base="speech-title" key={titleKey}>{title}</Display>
      <div className="speech-listen" ref={ref}>
        <div className="speech-phrase" data-long={isLongPhrase(text) || undefined}>
          <MarkedPhrase marks={marks} text={text} lang={lang} />
          <p className="speech-phrase-pt">{translation}</p>
        </div>
        {children}
        {said ? <p className="speech-heard"><span>{said.label}</span> <q lang={lang}>{said.text}</q></p> : null}
      </div>
    </div>
  )
}

export function AnswerActions({ note, children }: { note?: string; children: ReactNode }) {
  return (
    <div className="speech-result">
      {note ? <p className="speech-note" role="status">{note}</p> : null}
      <div className="speech-actions">{children}</div>
    </div>
  )
}
