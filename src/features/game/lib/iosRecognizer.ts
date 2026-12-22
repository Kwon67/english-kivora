import type { Recognizer } from './speechListener'
import { logSpeech, logSpeechAttempt } from './speechLog'

/**
 * O reconhecedor de voz no iPhone e no iPad, onde todo navegador é o Safari por baixo.
 *
 * No iOS 27 uma escuta CORTADA com `stop()` ou `abort()` deixa as próximas surdas: o microfone acende, `start` e
 * `audiostart` chegam, e nenhum texto vem, por mais de meio minuto ou até fechar o Safari
 * (https://bugs.webkit.org/show_bug.cgi?id=321436). O que funciona nos relatos de lá é o que está aqui:
 * - uma voz curta antes de cada escuta, e `start()` assim que ela termina;
 * - `continuous = false`, para o próprio Safari encerrar quando a pessoa para de falar;
 * - nunca cortar. Só se corta uma escuta que já não responde, ou quando a pessoa sai da tela com o microfone aberto.
 *
 * Um reconhecedor só para o app inteiro: abrir o da próxima frase enquanto o anterior fecha também é um corte.
 */

export type WarmUp = 'spoken' | 'muted' | 'none'
const WARM_UP_KEY = 'kivora_speech_warm_up'
const WARM_UP_TEXT = 'Your turn.'
const WARM_UP_LIMIT_MS = 2_600
/** Depois da resposta o Safari ainda ouve por um instante e fecha sozinho. */
const CLOSE_LIMIT_MS = 6_000
const REOPEN_LIMIT_MS = 3_500

export function readWarmUp(): WarmUp {
  try {
    const saved = localStorage.getItem(WARM_UP_KEY)
    if (saved === 'muted' || saved === 'none') return saved
  } catch { /* Preferência opcional. */ }
  return 'spoken'
}
export function saveWarmUp(value: WarmUp) {
  try { localStorage.setItem(WARM_UP_KEY, value) } catch { /* Preferência opcional. */ }
}

export function isIosDevice(userAgent = navigator.userAgent, touchPoints = navigator.maxTouchPoints) {
  return /iP(hone|ad|od)/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1)
}

/** Fala um instante e chama `done` uma vez só, mesmo que o Safari nunca avise que terminou. */
function warmUp(done: () => void): () => void {
  const mode = readWarmUp()
  const synth = typeof window === 'undefined' ? undefined : window.speechSynthesis
  if (mode === 'none' || !synth || typeof SpeechSynthesisUtterance === 'undefined') { done(); return () => undefined }

  let over = false
  const finish = (how: string) => {
    if (over) return
    over = true
    clearTimeout(limit)
    logSpeech(`voz ${how}`)
    done()
  }
  const line = new SpeechSynthesisUtterance(WARM_UP_TEXT)
  line.lang = 'en-US'
  line.volume = mode === 'muted' ? 0 : 1
  line.onend = () => finish('terminou')
  line.onerror = (event) => finish(`falhou (${event.error})`)
  const limit = setTimeout(() => { synth.cancel(); finish('sem aviso de fim') }, WARM_UP_LIMIT_MS)
  if (synth.speaking || synth.pending) synth.cancel()
  synth.speak(line)
  return () => { if (!over) { over = true; clearTimeout(limit); synth.cancel() } }
}

type Request = { client: Recognizer }

export function createIosRecognizer(NativeRecognizer: new () => Recognizer, prepare: (done: () => void) => () => void = warmUp) {
  const native = new NativeRecognizer()
  native.lang = 'en-US'
  native.continuous = false
  native.interimResults = true
  native.maxAlternatives = 1

  /** De quem é a escuta aberta agora, e a quem ainda interessa o que ela disser. */
  let running: Request | null = null
  let wanted: Request | null = null
  let stopPreparing: () => void = () => undefined
  let closeTimer: ReturnType<typeof setTimeout> | undefined
  const waiting = new Set<() => void>()

  const target = () => (running && running === wanted ? running.client : null)
  function closed() {
    running = null
    clearTimeout(closeTimer)
    const calls = [...waiting]
    waiting.clear()
    calls.forEach((call) => call())
  }
  function cut(why: string) {
    if (!running) return
    logSpeech(`cortada: ${why}`)
    try { native.abort?.() } catch { /* Já estava fechada. */ }
    clearTimeout(closeTimer)
    // Uma escuta surda às vezes nem avisa que fechou.
    closeTimer = setTimeout(closed, 900)
  }
  /** Chama `run` quando nenhuma escuta estiver aberta, ou quando o prazo acabar. */
  function whenClosed(run: () => void, limit: number, late?: () => void) {
    if (!running) { run(); return }
    let done = false
    const once = () => { if (!done) { done = true; clearTimeout(timer); waiting.delete(once); run() } }
    const timer = setTimeout(late ?? once, limit)
    waiting.add(once)
  }

  native.onstart = () => { logSpeech('iniciou'); target()?.onstart?.() }
  native.onaudiostart = () => { logSpeech('som aberto'); target()?.onaudiostart?.() }
  native.onspeechstart = () => { logSpeech('ouviu fala'); target()?.onspeechstart?.() }
  native.onresult = (event) => {
    const last = event.results[event.results.length - 1]
    logSpeech(`${last?.isFinal ? 'final' : 'texto'}: ${last?.[0]?.transcript ?? ''}`)
    target()?.onresult?.(event)
  }
  native.onerror = (event) => { logSpeech(`erro: ${event.error}`); target()?.onerror?.(event) }
  native.onend = () => {
    logSpeech('fim')
    const client = target()
    closed()
    client?.onend?.()
  }

  return {
    whenClosed,
    /** Cada tela recebe o seu; por trás é sempre o mesmo reconhecedor. */
    client(): Recognizer {
      let request: Request | null = null
      const client: Recognizer = {
        lang: 'en-US', continuous: false, interimResults: true, maxAlternatives: 1,
        onstart: null, onaudiostart: null, onspeechstart: null, onresult: null, onerror: null, onend: null,
        start() {
          stopPreparing()
          const mine: Request = { client }
          request = wanted = mine
          logSpeechAttempt(`toque (${readWarmUp()})${running ? ', esperando fechar' : ''}`)
          const open = () => {
            if (wanted !== mine) return
            stopPreparing = prepare(() => {
              if (wanted !== mine) return
              try {
                running = mine
                native.start()
              } catch (error) {
                running = null
                logSpeech(`start falhou: ${error instanceof Error ? error.name : 'erro'}`)
                client.onerror?.({ error: 'start-failed' })
              }
            })
          }
          whenClosed(open, REOPEN_LIMIT_MS, () => cut('a anterior não fechou'))
        },
        /** Corta. Só para uma escuta que não responde. */
        stop() {
          if (!request || wanted !== request) return
          stopPreparing()
          wanted = null
          if (running === request) cut('sem resposta')
        },
        /** A resposta já veio: deixa o Safari fechar sozinho. */
        release() {
          if (!request || wanted !== request) return
          stopPreparing()
          wanted = null
          if (running !== request) return
          clearTimeout(closeTimer)
          closeTimer = setTimeout(() => cut('não fechou sozinha'), CLOSE_LIMIT_MS)
        },
        /** Saiu da tela com o microfone aberto. */
        abort() {
          if (!request || wanted !== request) return
          stopPreparing()
          wanted = null
          if (running === request) cut('saiu da tela')
        },
      }
      return client
    },
  }
}
