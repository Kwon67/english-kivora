'use client'

import './exercise.css'
import { Fragment, type ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import type { MarkedWord } from '@/features/game/lib/markWords'

type AnswerResultProps = {
  tone: 'right' | 'near' | 'wrong'
  /** The verdict in two beats: a plain word and the one that carries it. */
  title: ReactNode
  /** The phrase to keep. With marks, it shows by itself what was missing. */
  phrase: string | MarkedWord[]
  lang: 'en' | 'pt-BR'
  meaning?: string
  audio?: ReactNode
  /** What the learner answered, when it was not that. */
  given?: string
  note?: string
  onNext: () => void
}

/** What an exercise answers back: the verdict, the phrase itself and one way forward. Every exercise ends in this one. */
export default function AnswerResult({ tone, title, phrase, lang, meaning, audio, given, note, onNext }: AnswerResultProps) {
  return (
    <div className="kx-result" data-tone={tone}>
      <h2 className="kx-verdict" role="status">{title}</h2>
      <div className="kx-sheet">
        <p className="kx-phrase" lang={lang}>
          {typeof phrase === 'string' ? phrase : phrase.map((word, i) => (
            <Fragment key={i}>{i > 0 && ' '}{word.ok ? word.text : <mark>{word.text}</mark>}</Fragment>
          ))}
        </p>
        {(meaning || audio) && <div className="kx-sheet-row">{meaning && <p>{meaning}</p>}{audio}</div>}
        {given && <p className="kx-given"><span>Você escreveu</span> <em lang={lang}>{given}</em></p>}
      </div>
      {note && <p className="kx-note">{note}</p>}
      <button type="button" onClick={onNext} className="kx-go">Continuar <ArrowRight aria-hidden="true" /></button>
    </div>
  )
}
