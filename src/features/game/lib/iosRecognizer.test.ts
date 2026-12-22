import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createIosRecognizer, isIosDevice } from './iosRecognizer'
import { createSpeechListener, type Recognizer, type SpeechPhase, type SpeechProblem } from './speechListener'
import { isPreviewHost } from './speechSupport'

/** O Safari do iOS 27 como os relatos descrevem: escuta cortada deixa a próxima surda, a menos que uma voz venha antes. */
class SafariRecognizer {
  static current: SafariRecognizer
  lang = ''; continuous = true; interimResults = false; maxAlternatives = 0
  onstart = null; onaudiostart = null; onspeechstart = null; onresult = null; onerror = null; onend = null
  open = false
  cuts = 0
  starts = 0
  /** Uma escuta surda também não fecha quando é cortada. */
  deaf = false
  constructor() { SafariRecognizer.current = this }
  start() {
    if (this.open) throw new DOMException('already started', 'InvalidStateError')
    this.open = true; this.starts += 1
    setTimeout(() => { (this as unknown as Recognizer).onstart?.(); (this as unknown as Recognizer).onaudiostart?.() }, 50)
  }
  stop() { this.abort() }
  abort() { this.cuts += 1; if (!this.deaf) this.end() ; else this.open = false }
  end() { if (!this.open) return; this.open = false; (this as unknown as Recognizer).onend?.() }
  hear(transcript: string, isFinal = false) {
    if (this.open && !this.deaf) (this as unknown as Recognizer).onresult?.({ results: [{ 0: { transcript }, length: 1, isFinal }] })
  }
}

const VOICE_MS = 700
const REVIVE_MS = 300
function setup() {
  const voice = vi.fn((done: () => void) => { const timer = setTimeout(done, VOICE_MS); return () => clearTimeout(timer) })
  const letGo = vi.fn()
  const revive = vi.fn((done: (letGo: () => void) => void) => { const timer = setTimeout(() => done(letGo), REVIVE_MS); return () => clearTimeout(timer) })
  const ios = createIosRecognizer(SafariRecognizer as unknown as new () => Recognizer, voice, revive)
  const safari = SafariRecognizer.current
  const card = (expectedPhrase: string, fast = false) => {
    const phases: SpeechPhase[] = []
    const done: string[] = []
    const problems: SpeechProblem[] = []
    const quiet = vi.fn()
    const listener = createSpeechListener({
      recognizer: ios.client(), closesItself: true, expectedPhrase, fast,
      onPhase: (phase) => phases.push(phase), onHeard: () => undefined, onQuiet: quiet,
      onDone: (text) => done.push(text), onProblem: (problem) => problems.push(problem),
    })
    return { listener, phases, done, problems, quiet }
  }
  return { ios, safari, voice, revive, letGo, card }
}
const wait = (ms: number) => vi.advanceTimersByTime(ms)
const OPEN = VOICE_MS + 50 + 200

beforeEach(() => {
  vi.useFakeTimers()
  const kept = new Map<string, string>()
  vi.stubGlobal('sessionStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value), removeItem: (key: string) => kept.delete(key) })
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('a escuta no iPhone', () => {
  it('fala antes de abrir, e só pede pra falar com o som entrando', () => {
    const { safari, voice, card } = setup()
    const { listener, phases } = card('Goodbye')
    listener.start()
    expect(voice).toHaveBeenCalledTimes(1)
    wait(VOICE_MS - 10)
    expect(safari.starts).toBe(0)
    wait(10 + 50 + 200)
    expect(safari.starts).toBe(1)
    expect(phases).toEqual(['opening', 'listening'])
    expect(safari.continuous).toBe(false)
  })

  it('várias frases seguidas sem cortar nenhuma escuta', () => {
    const { safari, voice, card } = setup()
    for (const phrase of ['Goodbye', 'Good morning', 'See you later', 'Thank you']) {
      const { listener, done } = card(phrase)
      listener.start(); wait(OPEN)
      safari.hear(phrase)
      expect(done).toEqual([phrase])
      listener.dispose()
      wait(400); safari.hear(phrase, true); safari.end()
    }
    expect([safari.starts, voice.mock.calls.length, safari.cuts]).toEqual([4, 4, 0])
  })

  it('a próxima frase espera a anterior fechar', () => {
    const { safari, card } = setup()
    const first = card('Goodbye')
    first.listener.start(); wait(OPEN); safari.hear('Goodbye'); first.listener.dispose()
    const second = card('Thank you')
    second.listener.start(); wait(1000)
    expect(safari.starts).toBe(1)
    safari.hear('Thank you')
    expect(second.done).toEqual([])
    safari.end(); wait(OPEN)
    expect(safari.starts).toBe(2)
    safari.hear('Thank you')
    expect(second.done).toEqual(['Thank you'])
    expect(safari.cuts).toBe(0)
  })

  it('o texto final corrige o rascunho, sem precisar cortar', () => {
    const { safari, card } = setup()
    const { listener, done } = card('Goodbye')
    listener.start(); wait(OPEN)
    safari.hear('bye'); wait(1700)
    expect(done).toEqual([])
    safari.hear('Goodbye', true); safari.end()
    expect(done).toEqual(['Goodbye'])
    expect(safari.cuts).toBe(0)
  })

  it('escuta surda: avisa, reabre no toque e, se continuar, oferece saída', () => {
    const { safari, card } = setup()
    const { listener, quiet, problems, phases } = card('Goodbye')
    safari.deaf = true
    listener.start(); wait(OPEN); safari.hear('Goodbye')
    wait(6000)
    expect(quiet).toHaveBeenCalledTimes(1)
    listener.stop()
    expect(phases.at(-1)).toBe('opening')
    wait(1000 + REVIVE_MS + OPEN)
    expect(safari.starts).toBe(2)
    expect(phases.at(-1)).toBe('listening')
    wait(6100)
    listener.stop()
    expect(problems).toEqual(['stuck'])
    expect(phases.at(-1)).toBe('idle')
  })

  it('volta a ouvir depois do toque quando a surdez passou', () => {
    const { safari, card } = setup()
    const { listener, done } = card('Goodbye')
    safari.deaf = true
    listener.start(); wait(OPEN + 6000); listener.stop()
    safari.deaf = false
    wait(1000 + REVIVE_MS + OPEN); safari.hear('Goodbye')
    expect(done).toEqual(['Goodbye'])
  })

  it('sem tocar em nada, a tela não fica presa em "Pode falar"', () => {
    const { safari, card } = setup()
    const { listener, problems, phases } = card('Goodbye')
    safari.deaf = true
    listener.start(); wait(60_000)
    expect(problems).toHaveLength(1)
    expect(phases.at(-1)).toBe('idle')
  })

  it('silêncio que o próprio Safari encerra vira aviso, não escuta reaberta em seguida', () => {
    const { safari, card } = setup()
    const { listener, problems } = card('Goodbye')
    listener.start(); wait(OPEN + 3000); safari.end(); wait(5000)
    expect(problems).toEqual(['silent'])
    expect(safari.starts).toBe(1)
  })

  it('sair da tela com o microfone aberto fecha o microfone', () => {
    const { safari, card } = setup()
    const { listener } = card('Goodbye')
    listener.start(); wait(OPEN); listener.dispose()
    expect(safari.open).toBe(false)
  })

  it('parar e tocar de novo retoma a mesma escuta, sem cortar nem abrir outra', () => {
    const { safari, revive, voice, card } = setup()
    const { listener, phases, done, problems } = card('Goodbye')
    listener.start(); wait(OPEN + 1000)
    listener.stop()
    expect(phases.at(-1)).toBe('idle')
    wait(2000)
    listener.start(); wait(200)
    expect(phases.at(-1)).toBe('listening')
    safari.hear('Goodbye')
    expect([done, problems]).toEqual([['Goodbye'], []])
    expect([safari.starts, safari.cuts, voice.mock.calls.length, revive.mock.calls.length]).toEqual([1, 0, 1, 0])
  })

  it('parar e tocar várias vezes continua ouvindo', () => {
    const { safari, card } = setup()
    const { listener, done } = card('Goodbye')
    listener.start(); wait(OPEN)
    for (let i = 0; i < 4; i += 1) { wait(800); listener.stop(); wait(1500); listener.start(); wait(200) }
    safari.hear('Goodbye')
    expect(done).toEqual(['Goodbye'])
    expect(safari.cuts).toBe(0)
  })

  it('depois de uma pausa longa, religa o microfone antes de ouvir e solta depois que ele abriu', () => {
    const { safari, revive, letGo, card } = setup()
    const { listener, phases, done } = card('Goodbye')
    listener.start(); wait(OPEN); listener.stop(); wait(7000)
    expect([safari.cuts, safari.open]).toEqual([1, false])
    listener.start(); wait(VOICE_MS + REVIVE_MS - 20)
    expect(safari.starts).toBe(1)
    wait(20 + 50 + 200)
    expect(revive).toHaveBeenCalledTimes(1)
    expect(phases.at(-1)).toBe('listening')
    expect(letGo).not.toHaveBeenCalled()
    wait(500)
    expect(letGo).toHaveBeenCalledTimes(1)
    safari.hear('Goodbye')
    expect(done).toEqual(['Goodbye'])
  })

  it('depois que uma escuta ouviu, a próxima não precisa religar', () => {
    const { safari, revive, card } = setup()
    const { listener } = card('Goodbye')
    listener.start(); wait(OPEN); listener.stop(); wait(7000)
    listener.start(); wait(OPEN + REVIVE_MS); safari.hear('Goodbye'); wait(300); safari.end()
    listener.start(); wait(OPEN)
    expect(safari.starts).toBe(3)
    expect(revive).toHaveBeenCalledTimes(1)
  })

  it('parar enquanto religa não abre nada, e solta o microfone', () => {
    const { safari, card } = setup()
    const { listener } = card('Goodbye')
    listener.start(); wait(OPEN); listener.stop(); wait(7000)
    listener.start(); wait(VOICE_MS + 100); listener.dispose(); wait(5000)
    expect(safari.starts).toBe(1)
  })

  it('um áudio que começa com a escuta guardada fecha o microfone', () => {
    const { ios, safari, card } = setup()
    const { listener } = card('Goodbye')
    listener.start(); wait(OPEN); listener.stop(); ios.dropParked()
    expect(safari.open).toBe(false)
  })

  it('sair da tela com a escuta guardada fecha o microfone', () => {
    const { safari, card } = setup()
    const { listener } = card('Goodbye')
    listener.start(); wait(OPEN); listener.stop(); listener.dispose()
    expect(safari.open).toBe(false)
  })

  it('o que se fala com a escuta guardada não entra na próxima tentativa', () => {
    const { safari, card } = setup()
    const { listener, done } = card('Goodbye')
    listener.start(); wait(OPEN); listener.stop(); wait(500)
    safari.hear('conversa de fundo'); listener.start(); wait(500)
    safari.hear('conversa de fundo', true); safari.end(); wait(OPEN)
    expect(done).toEqual([])
    safari.hear('Goodbye')
    expect(done).toEqual(['Goodbye'])
  })

  it('sair antes de abrir não abre nada depois', () => {
    const { safari, card } = setup()
    const { listener } = card('Goodbye')
    listener.start(); wait(200); listener.dispose(); wait(5000)
    expect(safari.starts).toBe(0)
  })
})

it('reconhece iPhone e iPad, inclusive o iPad que se diz Mac', () => {
  expect(isIosDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)', 5)).toBe(true)
  expect(isIosDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true)
  expect(isIosDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false)
  expect(isIosDevice('Mozilla/5.0 (Linux; Android 16)', 5)).toBe(false)
})

it('o diagnóstico só existe em endereço de prévia', () => {
  expect(isPreviewHost('english-kivora-git-fix-microfone-iphone-kwon67s-projects.vercel.app')).toBe(true)
  for (const host of ['kivoraenglish.com.br', 'www.kivoraenglish.com.br', 'english-kivora.vercel.app', 'english-kivora-git-main-kwon67s-projects.vercel.app', 'english-kivora-kwon67s-projects.vercel.app']) expect(isPreviewHost(host)).toBe(false)
})
