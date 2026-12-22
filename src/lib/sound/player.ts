import { AUDIO_STOP_EVENT } from '@/lib/audioEvents'
import { leafAir, room, strike } from './bamboo'
import { lengthOf, type Hit } from './score'
import { soundOn } from './soundPreference'

/**
 * Toca a partitura no navegador.
 *
 * - A frase em inglês manda: quando ela começa, estes sons baixam na hora; se ela já estava tocando, eles nascem baixos.
 * - O iPhone no silencioso cala o Web Audio, e é assim que tem que ser: ninguém pediu para furar o silencioso. Por isso a
 *   sessão de áudio da página não é trocada, e toda animação funciona inteira sem som.
 * - O microfone manda mais ainda: do toque nele até ele fechar, nada toca e o áudio fica parado (ver hushSounds). No iPhone
 *   um som com o microfone aberto pode deixar o reconhecimento de voz surdo.
 * - Trocar de app deixa o contexto do Safari parado ou "tocando" mudo (WebKit 276016). Na volta ele é refeito.
 */

/** Medido contra as frases gravadas: o acerto fica uns 5 dB abaixo da voz, a conclusão empata com ela. */
export const MASTER = 0.2
export const WET = 0.32
const DUCKED = 0.22
const WAKING = 0.16

type Rig = { context: AudioContext; bus: GainNode; notes: Map<string, AudioBuffer> }
let rig: Rig | null = null
let stale = false
/** O microfone está aberto ou abrindo. */
let micOpen = false
let micLimit: number | undefined
/** Quem espera o microfone fechar, e quem ainda está soando. */
const waiting = new Set<() => void>()
const sounding = new Set<() => void>()
let resting: number | undefined
let voice: HTMLMediaElement | null = null
let wanted: Hit[] = []

function build(): Rig | null {
  const Context = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Context) return null
  const context = new Context()
  const bus = context.createGain()
  const out = context.createGain()
  const wet = context.createGain()
  const space = context.createConvolver()
  const [left, right] = room(context.sampleRate)
  const echo = context.createBuffer(2, left.length, context.sampleRate)
  echo.copyToChannel(left, 0)
  echo.copyToChannel(right, 1)
  space.normalize = false
  space.buffer = echo
  wet.gain.value = WET
  out.gain.value = MASTER
  bus.gain.value = voicePlaying() ? DUCKED : 1
  bus.connect(out)
  bus.connect(wet).connect(space).connect(out)
  out.connect(context.destination)
  return { context, bus, notes: new Map() }
}

function ready(): Rig | null {
  if (typeof window === 'undefined') return null
  if (rig && (stale || rig.context.state === 'closed')) {
    void rig.context.close().catch(() => undefined)
    rig = null
  }
  stale = false
  if (!rig) {
    try { rig = build() } catch { rig = null }
    if (rig) warm(rig, wanted)
  }
  return rig
}

function buffer({ context, notes }: Rig, hit: Hit) {
  const key = hit.leaf ? `leaf${hit.leaf}` : [hit.freq, hit.force, hit.damp, hit.breath, hit.hold].join()
  let made = notes.get(key)
  if (!made) {
    const samples = hit.leaf ? leafAir(hit.leaf, context.sampleRate) : strike(hit, context.sampleRate)
    made = context.createBuffer(1, samples.length, context.sampleRate)
    made.copyToChannel(samples, 0)
    notes.set(key, made)
  }
  return made
}

const voicePlaying = () => Boolean(voice && !voice.paused && !voice.ended)

function duck(down: boolean) {
  if (!rig) return
  const { bus, context } = rig
  const now = context.currentTime
  bus.gain.cancelScheduledValues(now)
  bus.gain.setTargetAtTime(down ? DUCKED : 1, now, down ? 0.035 : 0.12)
}

/** O AudioButton avisa quando uma frase vai tocar, com o elemento dela. O som só cede quando a voz sai de verdade. */
function onVoice(event: Event) {
  const element = (event as CustomEvent).detail
  if (!(element instanceof HTMLMediaElement)) return
  voice = element
  const lift = () => { if (voice === element) duck(false) }
  element.addEventListener('playing', () => { if (voice === element) duck(true) }, { once: true })
  element.addEventListener('pause', lift, { once: true })
  element.addEventListener('ended', lift, { once: true })
}

/** O toque acorda o áudio antes de o clique chegar, para a resposta sair na hora. */
function unlock(event: Event) {
  if (!soundOn() || micOpen) return
  // Um toque no microfone não acorda o áudio: ele abriria junto com a escuta.
  if (event.target instanceof Element && event.target.closest('.speech-mic, [data-mic]')) return
  const current = ready()
  if (!current || current.context.state === 'running') return
  void current.context.resume().catch(() => undefined)
  rest(0)
}

/** Os avisos do navegador, ligados uma vez, quando a primeira tela com som carrega. */
function listen() {
  const passive = { passive: true, capture: true }
  // No iOS quem libera o áudio é o fim do toque; o começo só adianta o que já foi liberado.
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown']) window.addEventListener(type, unlock, passive)
  window.addEventListener(AUDIO_STOP_EVENT, onVoice)
  document.addEventListener('visibilitychange', () => { if (document.hidden) stale = Boolean(rig) })
}
if (typeof window !== 'undefined') listen()

/**
 * Toca agora. `delay` empurra a partitura inteira, em segundos, junto com a animação que ela acompanha.
 * Devolve quem cala o que ainda não soou.
 */
export function playHits(hits: Hit[], delay = 0): () => void {
  if (typeof window === 'undefined' || !soundOn() || document.hidden) return () => undefined
  // A escuta pode levar um instante para fechar depois da resposta. Passou disso, este som fica sem tocar.
  if (micOpen) {
    let silence: () => void = () => undefined
    const forget = whenMicRests(() => { silence = playHits(hits, delay) }, LATE_SOUND_MS, () => undefined)
    return () => { forget(); silence() }
  }
  const current = ready()
  if (!current) return () => undefined
  const { context, bus } = current
  const sources: AudioBufferSourceNode[] = []
  let cancelled = false
  const asked = performance.now()

  const schedule = () => {
    if (cancelled) return
    // Acordar o áudio (depois do microfone, por exemplo) leva um instante, e esse instante não se nota. Passou dele, as
    // notas que já ficaram para trás não tocam: atrasar tudo soaria fora da tela.
    const late = Math.max(0, (performance.now() - asked) / 1000 - WAKING)
    const start = context.currentTime + 0.004 - late
    for (const hit of hits) {
      const at = start + delay + hit.at
      if (at < context.currentTime - 0.06) continue
      const source = context.createBufferSource()
      source.buffer = buffer(current, hit)
      if (hit.pan && context.createStereoPanner) {
        const pan = context.createStereoPanner()
        pan.pan.value = hit.pan * 0.5
        source.connect(pan).connect(bus)
      } else source.connect(bus)
      source.start(Math.max(context.currentTime, at))
      sources.push(source)
    }
    rest(delay + lengthOf(hits))
  }
  const silence = () => {
    cancelled = true
    sounding.delete(silence)
    for (const source of sources) try { source.stop() } catch { /* Já tinha terminado. */ }
  }
  sounding.add(silence)
  window.setTimeout(() => sounding.delete(silence), (delay + lengthOf(hits) + 1) * 1000)
  if (context.state === 'running') schedule()
  else void context.resume().then(schedule).catch(() => undefined)

  return silence
}

/** Parado há um tempo, o áudio se desliga: não gasta bateria nem disputa o aparelho com o microfone ou com outra música. */
function rest(seconds: number) {
  window.clearTimeout(resting)
  resting = window.setTimeout(() => { if (rig?.context.state === 'running') void rig.context.suspend().catch(() => undefined) }, (seconds + 12) * 1000)
}

function warm(current: Rig, hits: Hit[]) {
  const wait = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 60))
  for (const hit of hits) wait(() => { if (rig === current) buffer(current, hit) })
}

/** Calcula as notas antes da hora, nas folgas do aparelho. Antes do primeiro toque não há onde guardar: fica o pedido. */
export function warmHits(hits: Hit[]) {
  if (!soundOn()) return
  wanted = hits
  if (rig) warm(rig, hits)
}

/** Do toque até a escuta abrir. Se ela nem abrir, o som volta sozinho depois disto. */
const MIC_OPENING_MS = 8_000
/** Uma escuta que nunca avisa que fechou não pode calar o app para sempre. */
const MIC_OPEN_LIMIT_MS = 75_000
const MIC_CLOSING_MS = 3_000
const LATE_SOUND_MS = 700

/**
 * O microfone vai abrir: tudo se cala agora e nada volta a tocar até `freeSounds`.
 *
 * O `suspend` vai mesmo com o áudio ainda acordando: o navegador faz os pedidos em ordem, e sem ele o áudio que o próprio
 * toque acordou abriria junto com a escuta. O contexto não é fechado porque um novo só tocaria depois de outro toque.
 */
export function hushSounds(limit = MIC_OPENING_MS) {
  if (typeof window === 'undefined') return
  micOpen = true
  window.clearTimeout(micLimit)
  micLimit = window.setTimeout(freeSounds, limit)
  window.clearTimeout(resting)
  for (const silence of [...sounding]) silence()
  if (rig && rig.context.state !== 'closed') void rig.context.suspend().catch(() => undefined)
}

/** O microfone fechou. O áudio continua parado até haver o que tocar. */
export function freeSounds() {
  if (!micOpen) return
  micOpen = false
  window.clearTimeout(micLimit)
  const calls = [...waiting]
  waiting.clear()
  for (const call of calls) call()
}

/** Chama `run` assim que o microfone fechar, ou agora se ele não está aberto. Passado `limit`, chama `late`. */
export function whenMicRests(run: () => void, limit: number, late = run): () => void {
  if (!micOpen) { run(); return () => undefined }
  const forget = () => { window.clearTimeout(timer); waiting.delete(call) }
  const call = () => { forget(); run() }
  const timer = window.setTimeout(() => { forget(); late() }, limit)
  waiting.add(call)
  return forget
}

type Ear = { start(): void; stop(): void; abort?(): void }

/**
 * O reconhecedor de voz do navegador com a trava de som junto: cala antes de cada `start` e solta no `end` que o próprio
 * navegador manda. Fica no reconhecedor, e não nas telas, para nenhuma escuta nova nascer sem ela.
 */
export function withSoundLock<T extends Ear>(Recognition: new () => T): new () => T {
  return function QuietRecognition() {
    const ear = new Recognition()
    const { start, stop, abort } = ear
    ear.start = () => {
      hushSounds(MIC_OPEN_LIMIT_MS)
      try { start.call(ear) } catch (error) {
        // "Já começou" é a única falha em que há microfone aberto.
        if (!(error instanceof Error && /InvalidState|already started/i.test(`${error.name} ${error.message}`))) freeSounds()
        throw error
      }
    }
    // Quem manda parar espera o `end`. Uma escuta surda às vezes nunca o manda.
    ear.stop = () => { if (micOpen) hushSounds(MIC_CLOSING_MS); stop.call(ear) }
    if (abort) ear.abort = () => { if (micOpen) hushSounds(MIC_CLOSING_MS); abort.call(ear) }
    ;(ear as unknown as Partial<EventTarget>).addEventListener?.('end', freeSounds)
    return ear
  } as unknown as new () => T
}

/** O mesmo para quem abre o microfone direto: solta quando `work` termina. */
export async function withSoundsHushed<T>(work: () => Promise<T>): Promise<T> {
  hushSounds(MIC_OPEN_LIMIT_MS)
  try { return await work() } finally { freeSounds() }
}
