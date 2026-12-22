import {
  getPhraseQuickSettleDelayMs,
  getPhraseSettleDelayMs,
  hasRecognizedSpeech,
  shouldFinishListeningImmediately,
  shouldRestartListeningAfterEnd,
  shouldUseQuickSilenceSettle,
} from './speakingListening'
import { spellLikePhrase } from './spokenForm'
import { createTranscriptKeeper, type HeardPart } from './speechTranscript'

/**
 * Uma tentativa de fala, do toque no microfone até o texto que vai ser corrigido.
 *
 * Três regras vêm de como o iPhone se comporta (conferido no código do WebKit):
 * - `start` chega ANTES de o microfone abrir; quem avisa que o som está entrando é `audiostart`. A tela só pede pra falar
 *   depois dele, senão a primeira sílaba se perde.
 * - O texto do meio do caminho pode recomeçar do zero depois de uma pausa. Quem junta os pedaços é `speechTranscript`.
 * - O texto final só vem DEPOIS de `stop()`. Corrigir antes dele era dar nota pra um rascunho.
 *
 * Sem React e sem `window`, para os testes rodarem a sequência de eventos do aparelho com relógio falso.
 */

export type RecognizerAlternative = { transcript: string; confidence?: number }
export type RecognizerResult = { readonly isFinal: boolean; readonly length: number; readonly [index: number]: RecognizerAlternative }

export type Recognizer = {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onstart: (() => void) | null
  onaudiostart: (() => void) | null
  onspeechstart: (() => void) | null
  onresult: ((event: { results: ArrayLike<RecognizerResult> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort?(): void
  /** Só no iPhone: a resposta já veio, deixa fechar sozinho em vez de cortar. */
  release?(): void
  /** Só no iPhone: parou sem ter falado, guarda a escuta para o próximo toque. */
  pause?(): void
}

export type SpeechPhase = 'idle' | 'opening' | 'listening' | 'checking'
export type SpeechProblem = 'silent' | 'stuck' | 'blocked' | 'no-mic' | 'network' | 'failed'

/** O aparelho não vai ouvir nesta sessão: não adianta tentar de novo. */
export const isBlockingProblem = (problem: SpeechProblem) => problem === 'blocked' || problem === 'no-mic'

type Options = {
  recognizer: Recognizer
  expectedPhrase: string
  /** iPhone: a escuta encerra sozinha e cortar uma deixa as próximas surdas (ver `iosRecognizer`). */
  closesItself?: boolean
  /** Blitz: partida cronometrada, esperas menores. */
  fast?: boolean
  onPhase: (phase: SpeechPhase) => void
  onHeard: (text: string) => void
  onDone: (text: string) => void
  onProblem: (problem: SpeechProblem) => void
  /** O microfone está aberto há um tempo e nada chegou. A escuta continua; a tela oferece uma saída. */
  onQuiet?: () => void
  /** Pede o microfone quando `start()` falha de vez. */
  askForMicrophone?: () => Promise<void>
}

const OPEN_LIMIT_MS = 25_000
const NO_AUDIO_EVENT_MS = 700
/** O som leva um instante pra estabilizar depois que o microfone abre. */
const MIC_WARM_MS = 160
const SILENCE_LIMIT_MS = 9_000
const LISTEN_LIMIT_MS = 18_000
const QUIET_HINT_MS = 6_000
const SELF_CLOSING_LIMIT_MS = 40_000
const SELF_CLOSING_OPEN_LIMIT_MS = 20_000
const SELF_CLOSING_FINAL_WAIT_MS = 2_500
/** Quem toca de novo com a tela ainda abrindo só está impaciente; depois disto, algo travou. */
const OPENING_IS_SLOW_MS = 4_000
const RELAUNCH_MS = 40
const RELAUNCH_WITHOUT_END_MS = 260
const MAX_RELAUNCHES = 14
const FINAL_TEXT_WAIT_MS = 1_200
const FINAL_TEXT_WAIT_FAST_MS = 700
/** Com a frase pela metade, uma pausa pra pensar não pode encerrar a tentativa. */
const MIN_PAUSE_MID_PHRASE_MS = 1_500

/**
 * A hipótese que o reconhecedor colocou em primeiro lugar, e nada mais. Procurar entre as outras a que mais se parece com
 * a resposta seria corrigir a prova com o gabarito na mão: quem dissesse "I don't remember" ganharia "I don't understand".
 */
function firstChoice(result: RecognizerResult): HeardPart {
  for (let index = 0; index < result.length; index += 1) {
    const text = result[index]?.transcript?.trim()
    if (text) return { text, isFinal: result.isFinal }
  }
  return { text: '', isFinal: result.isFinal }
}

export function createSpeechListener({ recognizer, expectedPhrase, fast = false, closesItself = false, onPhase, onHeard, onDone, onProblem, onQuiet, askForMicrophone }: Options) {
  const keeper = createTranscriptKeeper()
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  let phase: SpeechPhase = 'idle'
  let heard = ''
  let running = false
  /** Resultados de uma sessão anterior que ainda está fechando não entram nesta tentativa. */
  let accepting = false
  let sessions = 0
  let relaunches = 0
  let openedAt = 0
  let restarts = 0
  /** A tela já disse que nada chegou. */
  let quiet = false
  let askedForMicrophone = false

  const clear = (name: string) => { clearTimeout(timers.get(name)); timers.delete(name) }
  const later = (name: string, delay: number, run: () => void) => {
    clear(name)
    timers.set(name, setTimeout(() => { timers.delete(name); run() }, delay))
  }
  const clearAll = () => { timers.forEach((timer) => clearTimeout(timer)); timers.clear() }
  const setPhase = (next: SpeechPhase) => { if (next !== phase) { phase = next; onPhase(next) } }
  const cut = () => { try { recognizer.stop() } catch { /* Já estava parado. */ } }
  /** Encerra uma escuta que já deu o que tinha de dar. */
  const stopRecognizer = () => { if (closesItself) recognizer.release?.(); else cut() }

  function close() {
    clearAll()
    accepting = false
    setPhase('idle')
    if (running || closesItself) stopRecognizer()
  }
  function fail(problem: SpeechProblem) {
    if (closesItself && running) cut()
    close()
    onProblem(problem)
  }
  function finish() {
    if (phase === 'idle') return
    const text = heard
    if (!hasRecognizedSpeech(text)) { fail('silent'); return }
    close()
    onDone(text)
  }
  /** Para de ouvir e espera o texto final, que costuma corrigir o rascunho. */
  function check() {
    clearAll()
    setPhase('checking')
    if (!running) { finish(); return }
    if (closesItself) { later('final', fast ? FINAL_TEXT_WAIT_MS : SELF_CLOSING_FINAL_WAIT_MS, finish); return }
    later('final', fast ? FINAL_TEXT_WAIT_FAST_MS : FINAL_TEXT_WAIT_MS, finish)
    stopRecognizer()
  }
  function canSpeak() {
    clear('ready')
    if (phase !== 'opening') return
    clear('open')
    setPhase('listening')
    if (!closesItself && !timers.has('silence')) later('silence', SILENCE_LIMIT_MS, check)
    if (!timers.has('quiet')) later('quiet', QUIET_HINT_MS, () => { quiet = true; onQuiet?.() })
  }
  function waitForPause() {
    clear('silence')
    clear('quiet')
    const nearlyDone = shouldUseQuickSilenceSettle(expectedPhrase, heard)
    const pause = nearlyDone ? getPhraseQuickSettleDelayMs(expectedPhrase) : getPhraseSettleDelayMs(expectedPhrase, { fast })
    later('pause', nearlyDone || fast ? pause : Math.max(MIN_PAUSE_MID_PHRASE_MS, pause), check)
  }
  function launch() {
    if (phase !== 'opening' && phase !== 'listening') return
    try {
      recognizer.start()
    } catch (error) {
      const name = error instanceof Error ? `${error.name} ${error.message}` : ''
      if (/InvalidState|already started/i.test(name)) { relaunch(RELAUNCH_WITHOUT_END_MS); return }
      if (!askForMicrophone || askedForMicrophone) { fail('failed'); return }
      askedForMicrophone = true
      askForMicrophone().then(launch, () => fail('blocked'))
    }
  }
  function relaunch(delay: number) {
    if (relaunches >= MAX_RELAUNCHES) { if (hasRecognizedSpeech(heard)) check(); else fail('silent'); return }
    relaunches += 1
    // Enquanto nada foi dito, a tela volta a pedir pra esperar: o microfone está mesmo fechado.
    if (!hasRecognizedSpeech(heard) && phase === 'listening') setPhase('opening')
    later('launch', delay, launch)
  }

  recognizer.lang = 'en-US'
  recognizer.continuous = !closesItself
  recognizer.interimResults = true
  recognizer.maxAlternatives = 1

  recognizer.onstart = () => {
    running = true
    if (phase !== 'opening' && phase !== 'listening') { stopRecognizer(); return }
    accepting = true
    sessions += 1
    if (sessions > 1) keeper.nextSession()
    else later('limit', closesItself ? SELF_CLOSING_LIMIT_MS : LISTEN_LIMIT_MS, check)
    clear('open')
    if (phase === 'opening') later('ready', NO_AUDIO_EVENT_MS, canSpeak)
  }
  recognizer.onaudiostart = () => { if (accepting && phase === 'opening') later('ready', MIC_WARM_MS, canSpeak) }
  recognizer.onspeechstart = () => { if (accepting) canSpeak() }
  recognizer.onresult = (event) => {
    if (!accepting || phase === 'idle') return
    const text = keeper.take(Array.from(event.results, firstChoice), Date.now())
    if (!hasRecognizedSpeech(text)) return
    canSpeak()
    heard = text
    onHeard(text)
    if (shouldFinishListeningImmediately(expectedPhrase, spellLikePhrase(expectedPhrase, text))) finish()
    else if (phase === 'listening') waitForPause()
  }
  recognizer.onend = () => {
    running = false
    accepting = false
    if (phase === 'idle') return
    // No iPhone, religar logo depois de fechar abre uma escuta surda: corrige o que chegou.
    if (phase === 'checking' || closesItself) { finish(); return }
    if (!hasRecognizedSpeech(heard) || shouldRestartListeningAfterEnd(expectedPhrase, spellLikePhrase(expectedPhrase, heard))) relaunch(RELAUNCH_MS)
  }
  recognizer.onerror = ({ error }) => {
    if (phase === 'idle') return
    if (error === 'not-allowed' || error === 'service-not-allowed') { running = false; fail('blocked'); return }
    if (error === 'audio-capture') { running = false; fail('no-mic'); return }
    if (phase === 'checking') { running = false; finish(); return }
    if (error === 'network') { fail('network'); return }
    // Silêncio e interrupção: o `end` costuma vir em seguida e religar. Se não vier, religa daqui.
    if (closesItself && (error === 'no-speech' || error === 'aborted')) { running = false; finish(); return }
    if (error === 'no-speech' || error === 'aborted') { relaunch(RELAUNCH_WITHOUT_END_MS); return }
    fail('failed')
  }

  function begin() {
    keeper.reset()
    heard = ''
    sessions = 0
    relaunches = 0
    quiet = false
    openedAt = Date.now()
    onHeard('')
    setPhase('opening')
    later('open', closesItself ? SELF_CLOSING_OPEN_LIMIT_MS : OPEN_LIMIT_MS, () => fail(closesItself ? 'stuck' : 'failed'))
    // Se a tentativa anterior ainda está fechando, o `end` dela é que abre esta. No iPhone quem espera é o reconhecedor.
    if (!running || closesItself) launch()
    else later('launch', RELAUNCH_WITHOUT_END_MS, launch)
  }

  return {
    start() {
      if (phase !== 'idle') return
      restarts = 0
      begin()
    },
    /**
     * Toque no microfone enquanto ouve. Se algo já chegou, corrige. Se nada chegou, para, e o próximo toque ouve de novo.
     * Depois do aviso de que nada chegou, quem toca é que sabe que falou: abre outra escuta na hora. Na segunda vez sem
     * nada, diz que o microfone travou em vez de repetir pra sempre.
     */
    stop() {
      if (phase === 'idle' || phase === 'checking') return
      if (hasRecognizedSpeech(heard)) { check(); return }
      if (phase === 'opening' && Date.now() - openedAt < OPENING_IS_SLOW_MS) return
      if (phase === 'listening' && !quiet) {
        if (closesItself) recognizer.pause?.()
        close()
        return
      }
      if (restarts > 0) { fail('stuck'); return }
      restarts += 1
      clearAll()
      accepting = false
      cut()
      if (closesItself) running = false
      begin()
    },
    /** Tela escondida ou trocada: larga tudo sem avisar. */
    drop() {
      if (phase === 'idle') { if (closesItself && !hasRecognizedSpeech(heard)) recognizer.abort?.(); return }
      if (closesItself) cut()
      close()
    },
    dispose() {
      // Com a frase já dita, sair da tela não precisa cortar: ela fecha sozinha.
      if (closesItself && !hasRecognizedSpeech(heard)) recognizer.abort?.()
      close()
      recognizer.onstart = recognizer.onaudiostart = recognizer.onspeechstart = recognizer.onresult = recognizer.onerror = recognizer.onend = null
      if (!closesItself) try { recognizer.abort?.() } catch { /* Já estava parado. */ }
    },
  }
}

export type SpeechListener = ReturnType<typeof createSpeechListener>
