'use client'

import { useCallback, useMemo, useRef, useState } from 'react'
import { ArrowRight, Mic } from 'lucide-react'
import type { Card } from '@/types/database.types'
import AudioButton, { AUDIO_STOP_EVENT } from '@/components/ui/AudioButton'
import { AnswerActions, AnswerFrame, isLongPhrase, PhrasePanel } from '@/features/game/components/AnswerPanel'
import SpeechDiagnostics from '@/features/game/components/SpeechDiagnostics'
import { useSpeechListener } from '@/features/game/hooks/useSpeechListener'
import { whenMicrophoneCloses } from '@/features/game/lib/openRecognizer'
import { isBlockingProblem, type SpeechProblem } from '@/features/game/lib/speechListener'
import { judgeSpoken, markPhrase, spellLikePhrase, type SpokenResult } from '@/features/game/lib/spokenForm'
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
  /** Segue para a próxima frase sem contar acerto nem erro: quem não foi ouvido não errou. */
  onSkip?: () => void
  /**
   * Disparado UMA vez quando este aparelho não consegue ouvir (sem API, microfone negado ou
   * ausente) ou quando a pessoa prefere digitar. Quem renderiza decide o que fazer — o padrão é trocar para escuta
   * (ver `speechSupport.ts`); sem isto o único caminho era "Pular", que contava como erro.
   */
  onSpeechUnavailable?: (reason: SpeechUnavailableReason) => void
  variant?: 'practice' | 'blitz'
}

type Problem = SpeechProblem | 'unsupported'

function problemText(problem: Problem) {
  switch (problem) {
    case 'silent': return 'Não ouvi nada. Toque no microfone e espere aparecer “Pode falar”.'
    case 'stuck': return 'O microfone abriu, mas o som não chegou. Feche o navegador por completo e abra de novo, ou siga digitando.'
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

export default function SpeakingMode({ card, onCorrect, onWrong, onRetry, onSkip, onSpeechUnavailable, variant = 'practice' }: SpeakingModeProps) {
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
  /** A próxima frase toca sozinha, e tocar por cima de uma escuta que ainda fecha trava o microfone do iPhone. */
  const [leaving, setLeaving] = useState(false)
  const moveOn = (next: () => void) => { setLeaving(true); whenMicrophoneCloses(next) }

  const { phase, heard, quiet, start, stop } = useSpeechListener({
    expectedPhrase: englishPhrase,
    fast: isBlitzVariant,
    onDone(text) {
      const next = judgeSpoken(englishPhrase, text)
      // No Blitz a partida é cronometrada: o veredito já leva pra próxima.
      if (isBlitzVariant) {
        const latencyMs = Math.max(0, Date.now() - spokeAt.current)
        if (next.accepted) { feedback.success(); moveOn(() => onCorrect(latencyMs, 'move')); return }
        const { missingWords, extraWords } = scoreSpeechTranscript(englishPhrase, next.heard)
        feedback.error()
        moveOn(() => onWrong(latencyMs, 'move', { transcript: text, missingWords, extraWords }))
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

  const isLong = isLongPhrase(englishPhrase)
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
    : phase === 'checking' || leaving ? 'Conferindo'
      : phase === 'listening' ? (heard ? 'Estou ouvindo' : quiet ? 'Ainda não ouvi nada' : 'Pode falar')
        : 'Toque e fale quando quiser'
  const finish = () => {
    const latencyMs = Date.now() - openedAt
    moveOn(() => { if (passed.current) onCorrect(latencyMs, 'move'); else onWrong(latencyMs, 'move') })
  }
  const skip = () => { if (passed.current || missed.current) finish(); else moveOn(() => onSkip?.()) }
  const typeInstead = () => {
    unavailableSent.current = true
    onSpeechUnavailable?.(problem === 'stuck' ? 'stuck' : 'chosen')
  }
  const again = () => { onRetry?.(); speak() }

  return (
    <AnswerFrame tone="speaking" view={view} verdict={result?.verdict}>
      <PhrasePanel
        ref={phraseRef}
        titleKey={result ? result.verdict + misses : 'ask'}
        title={copy ? copy.title : <>Ouça e <em>repita.</em></>}
        text={englishPhrase}
        marks={marks}
        translation={card.portuguese_translation || card.pt}
        said={showHeard ? { label: 'Eu ouvi', text: heardText } : undefined}
      >
        <AudioButton
          className="speech-player"
          url={card.audio_url} fallbackText={englishPhrase}
          autoPlay={true}
          variant="game"
          stopSignal={audioStopSignal}
          disabled={busy}
        />
      </PhrasePanel>

      {result && copy ? (
        <AnswerActions note={copy.note}>
          <button type="button" className="g-pill" disabled={leaving} onClick={result.accepted ? finish : again}>
            {result.accepted ? <>Continuar <ArrowRight size={18} aria-hidden="true" /></> : <><Mic size={18} aria-hidden="true" /> Falar de novo</>}
          </button>
          <button type="button" className="g-pill g-pill--ghost" disabled={leaving} onClick={result.accepted ? again : finish}>{result.accepted ? 'Falar de novo' : 'Seguir assim mesmo'}</button>
        </AnswerActions>
      ) : (
        <div className="speech-record">
          <div>
            <button
              type="button"
              onClick={listening ? stop : speak}
              aria-label={quiet ? 'Tentar ouvir de novo' : listening ? 'Terminar de falar' : 'Falar a frase'}
              data-state={view === 'ask' ? 'idle' : view}
              disabled={unusable || leaving || phase === 'checking'}
              className="speech-mic"
            >
              {phase === 'checking' ? <span className="speech-dots" aria-hidden="true"><i /><i /><i /></span> : <Mic size={36} strokeWidth={1.6} aria-hidden="true" />}
            </button>
          </div>
          {problem && !busy ? null : <p key={status} className="speech-status" role="status">{status}</p>}
          {quiet && !heard ? <p className="speech-hint">Se você já falou, toque no microfone e fale outra vez.</p> : null}
          {problem && !busy ? (
            <div className="speech-recovery">
              <p role="alert">{problemText(problem)}</p>
              {/* Saída obrigatória, e nenhuma das duas conta erro: quem não foi ouvido não errou. */}
              <div>
                {onSpeechUnavailable ? <button type="button" className="gm-link" disabled={leaving} onClick={typeInstead}>Digitar esta frase</button> : null}
                {onSkip ? <button type="button" className="gm-link" disabled={leaving} onClick={skip}>Pular</button> : null}
              </div>
            </div>
          ) : null}
        </div>
      )}
      <SpeechDiagnostics />
    </AnswerFrame>
  )
}
