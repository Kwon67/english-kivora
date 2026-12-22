import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSpeechListener, type Recognizer, type SpeechPhase, type SpeechProblem } from './speechListener'
import { judgeSpoken } from './spokenForm'

type Say = [text: string, isFinal?: boolean]

/** Um reconhecedor de mentira que obedece à ordem de eventos do aparelho. */
function setup(expectedPhrase: string, { fast = false }: { fast?: boolean } = {}) {
  const phases: SpeechPhase[] = []
  const done: string[] = []
  const problems: SpeechProblem[] = []
  const recognizer = {
    onstart: null, onaudiostart: null, onspeechstart: null, onresult: null, onerror: null, onend: null,
    start: vi.fn(), stop: vi.fn(), abort: vi.fn(),
  } as unknown as Recognizer & { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }
  const listener = createSpeechListener({
    recognizer, expectedPhrase, fast,
    onPhase: (phase) => phases.push(phase), onHeard: () => undefined,
    onDone: (text) => done.push(text), onProblem: (problem) => problems.push(problem),
  })
  return {
    listener, recognizer, phases, done, problems,
    open() { recognizer.onstart?.(); recognizer.onaudiostart?.(); vi.advanceTimersByTime(200) },
    hear(...parts: Say[]) {
      recognizer.onresult?.({ results: parts.map(([transcript, isFinal = false]) => ({ 0: { transcript }, length: 1, isFinal })) })
    },
    wait: (ms: number) => vi.advanceTimersByTime(ms),
    end: () => recognizer.onend?.(),
  }
}

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

describe('o começo da fala', () => {
  it('só pede pra falar depois que o microfone abre, não quando a sessão começa', () => {
    const { listener, recognizer, phases, wait } = setup('Goodbye')
    listener.start()
    recognizer.onstart?.()
    wait(300)
    expect(phases).toEqual(['opening'])
    recognizer.onaudiostart?.()
    wait(200)
    expect(phases).toEqual(['opening', 'listening'])
  })

  it('não trava se o navegador nunca avisar que o som começou', () => {
    const { listener, recognizer, phases, wait } = setup('Goodbye')
    listener.start()
    recognizer.onstart?.()
    wait(800)
    expect(phases.at(-1)).toBe('listening')
  })

  it('junta "good" e "bye" quando o iPhone recomeça o texto depois de uma pausa', () => {
    const { listener, open, hear, wait, done } = setup('Goodbye')
    listener.start(); open()
    hear(['Good']); wait(700); hear(['Bye'])
    expect(done).toEqual(['Good Bye'])
    expect(judgeSpoken('Goodbye', done[0]).accepted).toBe(true)
  })

  it('não perde o começo quando a escuta fecha e reabre sozinha', () => {
    const { listener, open, hear, wait, end, done } = setup('Goodbye')
    listener.start(); open()
    hear(['Good', true]); end(); wait(60)
    open(); hear(['Bye'])
    expect(judgeSpoken('Goodbye', done[0]).accepted).toBe(true)
  })

  it('espera o texto final, que corrige o rascunho', () => {
    const { listener, recognizer, open, hear, wait, end, phases, done } = setup('Goodbye')
    listener.start(); open()
    hear(['bye']); wait(1600)
    expect(recognizer.stop).toHaveBeenCalled()
    expect(phases.at(-1)).toBe('checking')
    expect(done).toEqual([])
    hear(['Goodbye', true]); end()
    expect(done).toEqual(['Goodbye'])
  })

  it('quem fala só "bye" não ganha "goodbye"', () => {
    const { listener, open, hear, wait, end, done } = setup('Goodbye')
    listener.start(); open()
    hear(['bye']); wait(1600); hear(['Bye', true]); end()
    expect(done).toEqual(['Bye'])
    expect(judgeSpoken('Goodbye', done[0])).toMatchObject({ accepted: false, verdict: 'missing' })
  })
})

describe('frases maiores', () => {
  it('guarda a primeira metade quando o texto recomeça', () => {
    const { listener, open, hear, wait, end, done } = setup('I would like a coffee, please.')
    listener.start(); open()
    hear(['I']); hear(['I would']); hear(['I would like'])
    wait(1300); hear(['a']); wait(100); hear(['a coffee']); wait(100); hear(['a coffee please'])
    expect(judgeSpoken('I would like a coffee, please.', done[0]).accepted).toBe(true)
    end()
  })

  it('correções normais do rascunho não viram palavras a mais', () => {
    const { listener, open, hear, wait, done } = setup('What do you do for a living?')
    listener.start(); open()
    for (const text of ['Watch', 'What do', 'What do you', 'What do you do', 'What do you do for', 'What do you do for a', 'What do you do for a living']) { hear([text]); wait(120) }
    expect(done).toEqual(['What do you do for a living'])
  })

  it('aceita trechos repetidos do Android sem duplicar', () => {
    const { listener, open, hear, done } = setup('See you later')
    listener.start(); open()
    hear(['see', true], ['see you', true], ['see you later', true])
    expect(done).toEqual(['see you later'])
  })

  it('dá tempo de pensar no meio da frase', () => {
    const { listener, open, hear, wait, phases } = setup('Good morning')
    listener.start(); open()
    hear(['good']); wait(1400)
    expect(phases.at(-1)).toBe('listening')
  })
})

describe('quando não dá certo', () => {
  it('avisa que não ouviu nada', () => {
    const { listener, open, wait, end, problems } = setup('Goodbye')
    listener.start(); open(); wait(9100); end()
    expect(problems).toEqual(['silent'])
  })

  it('religa sozinho no silêncio curto e volta a pedir pra esperar', () => {
    const { listener, recognizer, open, wait, end, phases } = setup('Goodbye')
    listener.start(); open()
    recognizer.onerror?.({ error: 'no-speech' }); end(); wait(60)
    expect(recognizer.start).toHaveBeenCalledTimes(2)
    expect(phases.at(-1)).toBe('opening')
    open()
    expect(phases.at(-1)).toBe('listening')
  })

  it('microfone negado encerra na hora', () => {
    const { listener, recognizer, problems, phases } = setup('Goodbye')
    listener.start(); recognizer.onerror?.({ error: 'not-allowed' })
    expect(problems).toEqual(['blocked'])
    expect(phases.at(-1)).toBe('idle')
  })

  it('tocar enquanto ouve para, sem erro, e o próximo toque ouve de novo', () => {
    const { listener, recognizer, open, hear, end, wait, done, problems, phases } = setup('Goodbye')
    listener.start(); open(); listener.stop()
    expect(phases.at(-1)).toBe('idle')
    end(); listener.start()
    expect(recognizer.start).toHaveBeenCalledTimes(2)
    open(); wait(300); hear(['Goodbye'])
    expect([done, problems]).toEqual([['Goodbye'], []])
  })

  it('depois do aviso de que nada chegou, o toque já abre outra escuta', () => {
    const { listener, recognizer, open, hear, end, wait, done, phases } = setup('Goodbye')
    listener.start(); open(); wait(6100); listener.stop(); end(); wait(60)
    expect(recognizer.start).toHaveBeenCalledTimes(2)
    expect(phases.at(-1)).toBe('opening')
    open(); hear(['Goodbye'])
    expect(done).toEqual(['Goodbye'])
  })

  it('na segunda vez sem ouvir nada, diz que travou em vez de repetir pra sempre', () => {
    const { listener, open, end, wait, problems, phases } = setup('Goodbye')
    listener.start(); open(); wait(6100); listener.stop(); end(); wait(60); open(); wait(6100); listener.stop()
    expect(problems).toEqual(['stuck'])
    expect(phases.at(-1)).toBe('idle')
  })

  it('o primeiro toque de novo com a tela ainda abrindo não atrapalha', () => {
    const { listener, recognizer, wait } = setup('Goodbye')
    listener.start(); wait(500); listener.stop()
    expect(recognizer.stop).not.toHaveBeenCalled()
  })

  it('o que sobrou da tentativa anterior não entra na próxima', () => {
    const { listener, recognizer, open, hear, wait, end, done } = setup('Goodbye')
    listener.start(); open(); hear(['Goodbye'])
    expect(done).toHaveLength(1)
    listener.start(); hear(['Goodbye', true]); end(); wait(300)
    expect(done).toHaveLength(1)
    expect(recognizer.start).toHaveBeenCalledTimes(2)
    open(); hear(['Goodbye'])
    expect(done).toHaveLength(2)
  })
})
