/**
 * O que a escuta fez, passo a passo, para descobrir no aparelho da pessoa por que o microfone não respondeu.
 * Fica só na memória desta aba: nenhum som é gravado e nada é enviado. Quem mostra é `SpeechDiagnostics`, só na prévia.
 */
export type SpeechLogLine = { at: number; text: string; attempt: number }

const MAX_LINES = 60
let lines: readonly SpeechLogLine[] = []
let attempt = 0
let startedAt = 0
const listeners = new Set<() => void>()

export function logSpeech(text: string) {
  lines = [...lines, { at: Date.now() - startedAt, text, attempt }].slice(-MAX_LINES)
  listeners.forEach((listener) => listener())
}
export function logSpeechAttempt(text: string) {
  attempt += 1
  startedAt = Date.now()
  logSpeech(text)
}
export const readSpeechLog = () => lines
export function watchSpeechLog(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
