'use client'

import './speech.css'
import { useCallback, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ArrowRight, Mic } from 'lucide-react'
import type { Card } from '@/types/database.types'
import AudioButton, { AUDIO_STOP_EVENT } from '@/components/ui/AudioButton'
import Display from '@/components/ui/Display'
import { useSpeechListener } from '@/features/game/hooks/useSpeechListener'
import { isBlockingProblem, type SpeechProblem } from '@/features/game/lib/speechListener'
import { judgeSpoken, markPhrase, spellLikePhrase, type PhraseMark, type SpokenResult } from '@/features/game/lib/spokenForm'
import { scoreSpeechTranscript } from '@/features/game/lib/speech-scoring'
import type { SpeechUnavailableReason } from '@/features/game/lib/speechSupport'
import { CELEBRATION_COLORS } from '@/lib/brandColors'
import { burstFollowThrough } from '@/lib/celebrate'
import { feedback } from '@/lib/feedback'

export type SpeakingWrongDetails = {
  transcript: string
  missingWords: string[]
  extraWords: string[]
}

interface SpeakingModeProps {
  card: Card
  onCorrect: (latencyMs?: number, mode?: 'report' | 'move' | 'both') => void
  onWrong: (
    latencyMs?: number,
    mode?: 'report' | 'move' | 'both',
    details?: SpeakingWrongDetails
  ) => void
  onRetry?: () => void
  /**
   * Disparado UMA vez quando este aparelho não consegue ouvir (sem API, microfone negado ou
   * ausente). Quem renderiza decide o que fazer — o padrão é trocar para escuta
   * (ver `speechSupport.ts`); sem isto o único caminho era "Pular", que contava como erro.
   */
  onSpeechUnavailable?: (reason: SpeechUnavailableReason) => void
  variant?: 'practice' | 'blitz'
}

type Problem = SpeechProblem | 'unsupported'

function problemText(problem: Problem) {
  switch (problem) {
    case 'silent': return 'Não ouvi nada. Toque no microfone e espere aparecer “Pode falar”.'
    case 'blocked': return 'O microfone está bloqueado. Libere o microfone deste site nos ajustes do navegador.'
    case 'no-mic': return 'Não encontrei um microfone neste aparelho.'
    case 'unsupported': return 'Este navegador não reconhece voz. Abra o Kivora no Safari, Chrome ou Edge.'
    case 'network': return navigator.onLine
      ? 'O reconhecimento de voz não respondeu. Toque no microfone pra tentar de novo.'
      : 'Você está sem internet, e o reconhecimento de voz precisa dela.'
    default: return 'O microfone não abriu. Toque de novo e, se continuar, recarregue a página.'
  }
}

/** O que a tela diz depois de ouvir. Fala só do que chegou: o navegador reconhece palavras, não mede sotaque. */
function resultCopy({ verdict, marks }: SpokenResult, misses: number) {
  const gap = marks.length === 1 && marks[0].gap ? marks[0].text.slice(...marks[0].gap) : null
  const again = misses > 1 ? ' Num lugar sem barulho eu ouço melhor.' : ''
  switch (verdict) {
    case 'right': return { title: <>Entendi <em>tudo.</em></>, note: 'Cada palavra chegou como na frase.' }
    case 'missing': return {
      title: <>Faltou <em>um pedaço.</em></>,
      note: (gap ? `O “${gap.toLowerCase()}” não chegou até mim. Ouça e fale a palavra inteira.` : 'O que está marcado não chegou até mim. Ouça e fale a frase inteira.') + again,
    }
    case 'extra': return { title: <>Veio <em>coisa a mais.</em></>, note: `A frase está aí, mas ouvi outras palavras junto.${again}` }
    case 'almost': return { title: <>Quase <em>lá.</em></>, note: `O que está marcado soou como outra palavra.${again}` }
    default: return { title: <>Ouvi <em>outra coisa.</em></>, note: `Ouça mais uma vez e repita com calma.${again}` }
  }
}

function Phrase({ marks, text }: { marks: PhraseMark[]; text: string }) {
  return (
    <p className="speech-phrase-en" lang="en" aria-label={text}>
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

export default function SpeakingMode({ card, onCorrect, onWrong, onRetry, onSpeechUnavailable, variant = 'practice' }: SpeakingModeProps) {
  const isBlitzVariant = variant === 'blitz'
  const englishPhrase = card.english_phrase || card.en || ''
  const [result, setResult] = useState<SpokenResult | null>(null)
  const [heardText, setHeardText] = useState('')
  const [misses, setMisses] = useState(0)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [audioStopSignal, setAudioStopSignal] = useState(0)
  const [openedAt] = useState(() => Date.now())
  const spokeAt = useRef(openedAt)
  const unavailableSent = useRef(false)
  /** Repetir a frase é treino: cada card conta no máximo um erro e um acerto, e o acerto não se perde depois. */
  const missed = useRef(false)
  const passed = useRef(false)
  const phraseRef = useRef<HTMLDivElement>(null)

  const { phase, heard, start, stop } = useSpeechListener({
    expectedPhrase: englishPhrase,
    fast: isBlitzVariant,
    onDone(text) {
      const next = judgeSpoken(englishPhrase, text)
      // No Blitz a partida é cronometrada: o veredito já leva pra próxima.
      if (isBlitzVariant) {
        const latencyMs = Math.max(0, Date.now() - spokeAt.current)
        if (next.accepted) { feedback.success(); onCorrect(latencyMs, 'move'); return }
        const { missingWords, extraWords } = scoreSpeechTranscript(englishPhrase, next.heard)
        feedback.error()
        onWrong(latencyMs, 'move', { transcript: text, missingWords, extraWords })
        return
      }

      setHeardText(text)
      setResult(next)
      if (!next.accepted) {
        setMisses((count) => count + 1)
        feedback.error()
        if (!missed.current && !passed.current) onWrong(undefined, 'report')
        missed.current = true
        return
      }
      feedback.success()
      if (!passed.current) onCorrect(undefined, 'report')
      passed.current = true
      const box = phraseRef.current?.getBoundingClientRect()
      const origin = box ? { x: (box.left + box.width / 2) / window.innerWidth, y: Math.min(0.8, Math.max(0.2, (box.top + box.height / 2) / window.innerHeight)) } : { y: 0.5 }
      burstFollowThrough({ origin })
      void import('canvas-confetti').then(({ default: confetti }) => confetti({
        disableForReducedMotion: true, particleCount: 70, spread: 70, startVelocity: 32, scalar: 0.9, origin, colors: CELEBRATION_COLORS,
      })).catch(() => undefined)
    },
    onProblem(next) {
      setProblem(next)
      if (unavailableSent.current || (next !== 'unsupported' && !isBlockingProblem(next))) return
      unavailableSent.current = true
      onSpeechUnavailable?.(next === 'unsupported' ? 'unsupported' : next === 'no-mic' ? 'no-mic' : 'blocked')
    },
  })

  const speak = useCallback(() => {
    window.dispatchEvent(new Event(AUDIO_STOP_EVENT))
    setAudioStopSignal((value) => value + 1)
    setProblem(null)
    setResult(null)
    setHeardText('')
    spokeAt.current = Date.now()
    start()
  }, [start])

  const isLong = englishPhrase.length > 56
  // Numa frase comprida, o que falta já está marcado nela; repetir tudo embaixo só empurra os botões.
  const showHeard = result && !result.accepted && !(isLong && result.verdict === 'missing')
  const listening = phase === 'opening' || phase === 'listening'
  const busy = phase !== 'idle'
  const unusable = problem === 'unsupported' || problem === 'no-mic' || problem === 'blocked'
  const view = result ? (result.accepted ? 'right' : 'wrong') : phase === 'idle' ? 'ask' : phase
  const marks = useMemo(
    () => result?.marks ?? markPhrase(englishPhrase, heard && busy ? spellLikePhrase(englishPhrase, heard) : ''),
    [result, englishPhrase, heard, busy],
  )
  const copy = result ? resultCopy(result, misses) : null
  const status = phase === 'opening' ? 'Abrindo o microfone'
    : phase === 'checking' ? 'Conferindo'
      : phase === 'listening' ? (heard ? 'Estou ouvindo' : 'Pode falar')
        : 'Toque e fale quando quiser'
  const finish = () => {
    const latencyMs = Date.now() - openedAt
    if (passed.current) onCorrect(latencyMs, 'move')
    else onWrong(latencyMs, 'move')
  }
  const again = () => { onRetry?.(); speak() }

  return (
    <div data-tone="speaking" data-speech={view} data-verdict={result?.verdict} className={`exercise-prompt speech ${isBlitzVariant ? 'home-frosted-subtle rounded-container border border-brand-dark' : 'speech--practice'} mx-auto w-full max-w-[760px]`}>
      <div className="speech-instructions">
        <Display as="h2" base="speech-title" key={result ? result.verdict + misses : 'ask'}>{copy ? copy.title : <>Ouça e <em>repita.</em></>}</Display>
        <div className="speech-listen" ref={phraseRef}>
          <div className="speech-phrase" data-long={isLong || undefined}>
            <Phrase marks={marks} text={englishPhrase} />
            <p className="speech-phrase-pt">{card.portuguese_translation || card.pt}</p>
          </div>
          <AudioButton
            className={isBlitzVariant ? 'blitz-speech-player' : 'speech-player'}
            url={card.audio_url} fallbackText={englishPhrase}
            autoPlay={true}
            variant="game"
            stopSignal={audioStopSignal}
            disabled={busy}
          />
          {showHeard ? <p className="speech-heard"><span>Eu ouvi</span> <q lang="en">{heardText}</q></p> : null}
        </div>
      </div>

      {result && copy ? (
        <div className="speech-result">
          <p className="speech-note" role="status">{copy.note}</p>
          <div className="speech-actions">
            <button type="button" className="g-pill" onClick={result.accepted ? finish : again}>
              {result.accepted ? <>Continuar <ArrowRight size={18} aria-hidden="true" /></> : <><Mic size={18} aria-hidden="true" /> Falar de novo</>}
            </button>
            <button type="button" className="gm-link" onClick={result.accepted ? again : finish}>{result.accepted ? 'Falar de novo' : 'Seguir assim mesmo'}</button>
          </div>
        </div>
      ) : (
        <div className="speech-record">
          <div>
            <button
              type="button"
              onClick={listening ? stop : speak}
              aria-label={listening ? 'Terminar de falar' : 'Falar a frase'}
              data-blitz-mic={isBlitzVariant || undefined}
              data-state={view === 'ask' ? 'idle' : view}
              disabled={unusable || phase === 'checking'}
              className="speech-mic"
            >
              {phase === 'checking' ? <span className="speech-dots" aria-hidden="true"><i /><i /><i /></span> : <Mic size={36} strokeWidth={1.6} aria-hidden="true" />}
            </button>
          </div>
          <p key={status} className="speech-status" role="status">{status}</p>
          {problem && !busy ? (
            <div className="speech-recovery">
              <p role="alert">{problemText(problem)}</p>
              {/* Saída obrigatória: sem voz não há resposta, e a pessoa ficava presa neste card. */}
              <button type="button" className="gm-link" onClick={() => onWrong(Date.now() - openedAt, 'move')}>Pular esta frase</button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
