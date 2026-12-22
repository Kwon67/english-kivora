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
 * - não cortar. Quando a pessoa para sem ter falado, a mesma escuta fica guardada uns segundos e volta no toque seguinte.
 *
 * Quando o corte é inevitável (escuta que não responde, saída da tela, pausa longa), a próxima abertura religa o microfone
 * antes. Pelo código do WebKit do iOS 27, o corte desliga a sessão de áudio mas deixa a unidade do microfone marcada como
 * ligada, e a escuta seguinte não a liga de novo. Um `getUserMedia` com o cancelamento de eco DIFERENTE do que a escuta usa
 * obriga o Safari a montar essa unidade outra vez; com os mesmos ajustes ele só reaproveita a parada.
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
/** Parou sem falar: o microfone continua com a mesma escuta por este tempo, à espera de outro toque. */
const PARK_MS = 6_000
/** O Safari encerra qualquer escuta com um minuto. Uma já velha não vale a pena retomar. */
const RESUME_AGE_LIMIT_MS = 20_000
/** Sozinho, o Safari se recupera de um corte em um a dois minutos. */
const CUT_MEMORY_MS = 180_000
const CUT_KEY = 'kivora_speech_cut_at'
const REVIVE_LIMIT_MS = 6_000
const REVIVE_OVERLAP_MS = 500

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

/** Religa o microfone e entrega a quem chamou como soltá-lo, depois que a escuta nova abrir. */
function reviveMicrophone(done: (letGo: () => void) => void): () => void {
  let over = false
  const finish = (how: string, letGo: () => void = () => undefined) => {
    if (over) { letGo(); return }
    over = true
    clearTimeout(limit)
    logSpeech(`microfone ${how}`)
    done(letGo)
  }
  const limit = setTimeout(() => finish('sem resposta ao religar'), REVIVE_LIMIT_MS)
  const media = typeof navigator === 'undefined' ? undefined : navigator.mediaDevices
  if (!media?.getUserMedia) finish('sem como religar')
  else media.getUserMedia({ audio: { echoCancellation: false } }).then((stream) => {
    const [track] = stream.getAudioTracks()
    finish(`religado (eco ${String(track?.getSettings().echoCancellation)}${track?.muted ? ', mudo' : ''})`, () => stream.getTracks().forEach((item) => item.stop()))
  }, (error: unknown) => finish(`não religou (${error instanceof Error ? error.name : 'erro'})`))
  return () => { over = true; clearTimeout(limit) }
}

/** O corte sobrevive a recarregar a página, então a lembrança dele também. */
function readCutAt() {
  try { return Number(sessionStorage.getItem(CUT_KEY)) || 0 } catch { return 0 }
}
function saveCutAt(at: number) {
  try { if (at) sessionStorage.setItem(CUT_KEY, String(at)); else sessionStorage.removeItem(CUT_KEY) } catch { /* Só vale nesta página. */ }
}

type Request = { client: Recognizer }

export function createIosRecognizer(
  NativeRecognizer: new () => Recognizer,
  prepare: (done: () => void) => () => void = warmUp,
  revive: (done: (letGo: () => void) => void) => () => void = reviveMicrophone,
) {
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
  /** A escuta aberta está guardada: ninguém a ouve, e o próximo toque a retoma. */
  let parked = false
  let audioOpenAt = 0
  let cutAt = readCutAt()
  let letGoRevived: () => void = () => undefined
  const markCut = (at: number) => { if (at !== cutAt) { cutAt = at; saveCutAt(at) } }
  const releaseRevived = () => { const letGo = letGoRevived; letGoRevived = () => undefined; letGo() }
  const waiting = new Set<() => void>()

  const target = () => (running && running === wanted ? running.client : null)
  function closed() {
    running = null
    parked = false
    audioOpenAt = 0
    clearTimeout(closeTimer)
    releaseRevived()
    const calls = [...waiting]
    waiting.clear()
    calls.forEach((call) => call())
  }
  function cut(why: string) {
    if (!running) return
    logSpeech(`cortada: ${why}`)
    parked = false
    markCut(Date.now())
    try { native.abort?.() } catch { /* Já estava fechada. */ }
    clearTimeout(closeTimer)
    // Uma escuta surda às vezes nem avisa que fechou.
    closeTimer = setTimeout(closed, 900)
  }
  function closeSoon() {
    clearTimeout(closeTimer)
    closeTimer = setTimeout(() => cut('não fechou sozinha'), CLOSE_LIMIT_MS)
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
  native.onaudiostart = () => {
    logSpeech('som aberto')
    audioOpenAt = Date.now()
    // Só depois que a escuta tem o microfone: soltar antes desligaria a sessão de áudio de novo.
    setTimeout(releaseRevived, REVIVE_OVERLAP_MS)
    target()?.onaudiostart?.()
  }
  native.onspeechstart = () => { logSpeech('ouviu fala'); target()?.onspeechstart?.() }
  native.onresult = (event) => {
    const last = event.results[event.results.length - 1]
    logSpeech(`${last?.isFinal ? 'final' : 'texto'}: ${last?.[0]?.transcript ?? ''}`)
    markCut(0)
    // Falou com a escuta guardada: ela vai fechar sozinha com um texto que não é de ninguém.
    if (parked) { parked = false; closeSoon() }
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
    /** Um som vai tocar por cima da escuta guardada. */
    dropParked() { if (parked) cut('um áudio começou') },
    /** Cada tela recebe o seu; por trás é sempre o mesmo reconhecedor. */
    client(): Recognizer {
      let request: Request | null = null
      const client: Recognizer = {
        lang: 'en-US', continuous: false, interimResults: true, maxAlternatives: 1,
        onstart: null, onaudiostart: null, onspeechstart: null, onresult: null, onerror: null, onend: null,
        start() {
          stopPreparing()
          if (parked && running && audioOpenAt && Date.now() - audioOpenAt < RESUME_AGE_LIMIT_MS) {
            const same = running
            same.client = client
            request = wanted = same
            parked = false
            clearTimeout(closeTimer)
            logSpeechAttempt('toque, mesma escuta')
            const timer = setTimeout(() => { if (wanted === same && running === same) { client.onstart?.(); client.onaudiostart?.() } }, 0)
            stopPreparing = () => clearTimeout(timer)
            return
          }
          if (parked) cut('guardada tempo demais')
          const mine: Request = { client }
          request = wanted = mine
          logSpeechAttempt(`toque (${readWarmUp()})${running ? ', esperando fechar' : ''}`)
          const open = () => {
            if (wanted !== mine) return
            const begin = () => {
              if (wanted !== mine) return
              try {
                running = mine
                native.start()
              } catch (error) {
                running = null
                logSpeech(`start falhou: ${error instanceof Error ? error.name : 'erro'}`)
                releaseRevived()
                client.onerror?.({ error: 'start-failed' })
              }
            }
            let reviving = false
            const stopVoice = prepare(() => {
              if (wanted !== mine) return
              reviving = true
              if (!cutAt || Date.now() - cutAt > CUT_MEMORY_MS) { begin(); return }
              stopPreparing = revive((letGo) => {
                releaseRevived()
                letGoRevived = letGo
                begin()
              })
            })
            if (!reviving) stopPreparing = stopVoice
          }
          whenClosed(open, REOPEN_LIMIT_MS, () => cut('a anterior não fechou'))
        },
        /** Parou sem ter falado: guarda a escuta em vez de cortar, e o próximo toque a retoma. */
        pause() {
          if (!request || wanted !== request) return
          stopPreparing()
          wanted = null
          if (running !== request) return
          logSpeech('parou, escuta guardada')
          parked = true
          clearTimeout(closeTimer)
          closeTimer = setTimeout(() => cut('ninguém voltou'), PARK_MS)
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
          if (running === request) closeSoon()
        },
        /** Saiu da tela com o microfone aberto. */
        abort() {
          if (parked && running && running === request) { cut('saiu da tela'); return }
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
