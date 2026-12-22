import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * O microfone e os sons não podem estar abertos juntos: no iPhone isso deixa o reconhecimento de voz surdo.
 * O áudio falso demora para acordar e atende os pedidos em ordem, como o do Safari.
 */
const contexts: FakeContext[] = []
let audible: { stopped: boolean }[] = []

class FakeContext {
  state = 'suspended'
  sampleRate = 8000
  destination = {}
  log: string[] = []
  private queue = Promise.resolve()
  constructor() { contexts.push(this) }
  get currentTime() { return performance.now() / 1000 }
  private later(name: string, state: string) {
    this.log.push(name)
    this.queue = this.queue.then(() => new Promise<void>((done) => setTimeout(() => { this.state = state; done() }, 30)))
    return this.queue
  }
  resume() { return this.later('resume', 'running') }
  suspend() { return this.later('suspend', 'suspended') }
  close() { return this.later('close', 'closed') }
  private node() {
    const node: Record<string, unknown> = { gain: { value: 1, cancelScheduledValues() {}, setTargetAtTime() {} }, pan: { value: 0 } }
    node.connect = (next: unknown) => next
    return node
  }
  createGain() { return this.node() }
  createConvolver() { return this.node() }
  createStereoPanner() { return this.node() }
  createBuffer(channels: number, length: number) { return { channels, length, copyToChannel() {} } }
  createBufferSource() {
    const sound = { stopped: false }
    return { ...this.node(), start: () => audible.push(sound), stop: () => { sound.stopped = true } }
  }
}

class FakeRecognition extends EventTarget {
  started = 0
  fail: Error | null = null
  start() { if (this.fail) throw this.fail; this.started += 1 }
  stop() {}
  abort() {}
}
class FakeElement extends EventTarget {
  constructor(private mic: boolean) { super() }
  closest() { return this.mic ? this : null }
}

const sounding = () => audible.filter((sound) => !sound.stopped).length
let page: EventTarget
function tap(mic = false) {
  for (const type of ['pointerdown', 'pointerup']) {
    const event = new Event(type)
    Object.defineProperty(event, 'target', { value: new FakeElement(mic) })
    page.dispatchEvent(event)
  }
}
const hit = [{ at: 0, freq: 440, force: 0.5, damp: 0, breath: 0, hold: 0.1, pan: 0 }]

async function load() {
  vi.resetModules()
  return import('./player')
}

beforeEach(() => {
  vi.useFakeTimers()
  contexts.length = 0
  audible = []
  page = new EventTarget()
  vi.stubGlobal('window', Object.assign(page, {
    AudioContext: FakeContext,
    setTimeout: (run: () => void, wait?: number) => setTimeout(run, wait),
    clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
  }))
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }))
  vi.stubGlobal('Element', FakeElement)
  vi.stubGlobal('HTMLMediaElement', class {})
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('som e microfone', () => {
  it('toca normalmente quando o microfone está fechado', async () => {
    const { playHits } = await load()
    tap()
    await vi.advanceTimersByTimeAsync(100)
    playHits(hit)
    expect(sounding()).toBe(1)
  })

  it('o toque no microfone não acorda o áudio', async () => {
    await load()
    tap(true)
    expect(contexts).toHaveLength(0)
  })

  it('para o áudio mesmo quando ele ainda estava acordando', async () => {
    const { hushSounds } = await load()
    tap()
    expect(contexts[0].state).toBe('suspended')
    hushSounds()
    await vi.advanceTimersByTimeAsync(200)
    expect(contexts[0].state).toBe('suspended')
    expect(contexts[0].log.at(-1)).toBe('suspend')
  })

  it('cala o que estava soando e o que ainda ia soar', async () => {
    const { hushSounds, playHits } = await load()
    tap()
    playHits(hit)
    hushSounds()
    await vi.advanceTimersByTimeAsync(200)
    expect(sounding()).toBe(0)
  })

  it('com a escuta aberta, nenhum som e nenhum toque reabre o áudio', async () => {
    const { playHits, withSoundLock } = await load()
    tap()
    await vi.advanceTimersByTimeAsync(100)
    const ear = new (withSoundLock(FakeRecognition))()
    ear.start()
    await vi.advanceTimersByTimeAsync(100)
    const before = contexts[0].log.length
    playHits(hit)
    tap()
    await vi.advanceTimersByTimeAsync(20_000)
    expect(contexts[0].log.length).toBe(before)
    expect(contexts[0].state).toBe('suspended')
    expect(sounding()).toBe(0)
    expect(ear.started).toBe(1)
  })

  it('o som da resposta sai quando a escuta fecha logo depois', async () => {
    const { playHits, withSoundLock } = await load()
    tap()
    const ear = new (withSoundLock(FakeRecognition))()
    ear.start()
    playHits(hit)
    await vi.advanceTimersByTimeAsync(300)
    expect(sounding()).toBe(0)
    ear.dispatchEvent(new Event('end'))
    await vi.advanceTimersByTimeAsync(100)
    expect(sounding()).toBe(1)
  })

  it('o movimento não fica preso: passa do limite e segue sem som', async () => {
    const { whenMicRests, withSoundLock } = await load()
    const ear = new (withSoundLock(FakeRecognition))()
    ear.start()
    const run = vi.fn()
    whenMicRests(run, 1_400)
    await vi.advanceTimersByTimeAsync(1_399)
    expect(run).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    ear.dispatchEvent(new Event('end'))
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('escuta que não abriu, ou que nunca avisa que fechou, não cala o app para sempre', async () => {
    const { playHits, withSoundLock } = await load()
    tap()
    const ear = new (withSoundLock(FakeRecognition))()
    ear.fail = new Error('NotAllowed')
    expect(() => ear.start()).toThrow()
    playHits(hit)
    await vi.advanceTimersByTimeAsync(200)
    expect(sounding()).toBe(1)

    ear.fail = null
    ear.start()
    ear.abort()
    await vi.advanceTimersByTimeAsync(3_100)
    playHits(hit)
    await vi.advanceTimersByTimeAsync(200)
    expect(sounding()).toBe(1)
  })
})
