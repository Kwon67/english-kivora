import { strikeSeconds, type Strike } from './bamboo'

/**
 * A partitura do Kivora. Tudo em Ré maior pentatônico: qualquer nota combina com qualquer outra, então acerto, erro e
 * conclusão podem se encostar sem brigar.
 *
 * O motivo é o próprio nome, falado: Ki-VÓ-ra. Curta, forte e longa, e o descanso (Ré, Lá, Fá#).
 *
 * Os tempos daqui são também os tempos da tela. A animação importa RIGHT, WRONG, NEAR e SIGNATURE e encaixa cada
 * movimento na nota; mudar um número aqui muda os dois juntos.
 */

export const NOTE = {
  B3: 246.94, D4: 293.66, E4: 329.63, Fs4: 369.99, A4: 440, B4: 493.88,
  D5: 587.33, E5: 659.26, Fs5: 739.99, A5: 880, B5: 987.77, D6: 1174.66, E6: 1318.51,
} as const

/** Segundos desde o toque. */
export const RIGHT = { hit: 0, open: 0.085, second: 0.17 } as const
export const NEAR = { hit: 0, open: 0.085, half: 0.21 } as const
export const WRONG = { bend: 0, land: 0.46, again: 0.68 } as const
export const SIGNATURE = { ki: 0, vo: 0.15, ra: 0.52 } as const

export type Hit = Strike & {
  /** Segundos desde o começo. */
  at: number
  /** -1 esquerda, 1 direita. */
  pan?: number
  /** Uma folha caindo em vez de uma batida, com esta duração. */
  leaf?: number
}

/**
 * A melodia da lição: o acerto número n toca a nota n. No fim o aluno ouve a música que as próprias respostas fizeram.
 * Ela dá a volta em oito e termina sempre no ar, pedindo o motivo que fecha.
 */
const LINE = [
  NOTE.D5, NOTE.Fs5, NOTE.A5, NOTE.Fs5, NOTE.B5, NOTE.A5, NOTE.E5, NOTE.A5,
  NOTE.D5, NOTE.A5, NOTE.B5, NOTE.D6, NOTE.B5, NOTE.Fs5, NOTE.E5, NOTE.B5,
] as const
const SCALE = [NOTE.B4, NOTE.D5, NOTE.E5, NOTE.Fs5, NOTE.A5, NOTE.B5, NOTE.D6, NOTE.E6] as const
const LOW = Math.min(...LINE)
const HIGH = Math.max(...LINE)

export const melodyNote = (index: number) => LINE[((index % LINE.length) + LINE.length) % LINE.length]
/** De 0 (a mais grave) a 1 (a mais aguda): vira a altura do bambu. */
export const noteHeight = (index: number) => Math.log(melodyNote(index) / LOW) / Math.log(HIGH / LOW)

const stepsFrom = (freq: number, steps: number) => {
  const at = SCALE.indexOf(freq as (typeof SCALE)[number])
  return SCALE[Math.min(SCALE.length - 1, Math.max(0, at + steps))]
}

/** Certo: a mão encosta (abafada) e a nota abre. Com três seguidas, uma terceira responde em cima. */
export function rightHits(index: number, streak = 0): Hit[] {
  const note = melodyNote(index)
  const hits: Hit[] = [
    { at: RIGHT.hit, freq: stepsFrom(note, -2), force: 0.42, damp: 0.55, pan: -0.15 },
    { at: RIGHT.open, freq: note, force: 0.78, breath: 0.12, hold: 0.16, pan: 0.1 },
  ]
  if (streak >= 2) hits.push({ at: RIGHT.second, freq: stepsFrom(note, 2), force: 0.4, damp: 0.25, pan: 0.3 })
  return hits
}

/** Quase: o mesmo gesto, mas a nota para um degrau antes do descanso. Não é erro; é uma frase sem ponto final. */
export const nearHits = (): Hit[] => [
  { at: NEAR.hit, freq: NOTE.B4, force: 0.42, damp: 0.55, pan: -0.15 },
  { at: NEAR.open, freq: NOTE.D5, force: 0.6, damp: 0.15 },
  { at: NEAR.half, freq: NOTE.E5, force: 0.5, damp: 0.1, breath: 0.14, hold: 0.2, pan: 0.15 },
]

/** Errado: o bambu dobra (grave, com a mão em cima), uma folha desce, pousa, e a última nota já olha para cima. */
export const wrongHits = (): Hit[] => [
  { at: WRONG.bend, freq: NOTE.Fs4, force: 0.7, damp: 0.5, pan: -0.1 },
  { at: WRONG.bend + 0.05, freq: 1, leaf: WRONG.land - 0.05, pan: 0.2 },
  { at: WRONG.land, freq: NOTE.D4, force: 0.6, damp: 0.42, pan: 0.15 },
  { at: WRONG.again, freq: NOTE.A4, force: 0.46, damp: 0.12, breath: 0.12, hold: 0.12 },
]

/** Marcar uma opção: a unha no bambu. */
export const tickHits = (): Hit[] => [{ at: 0, freq: NOTE.D6, force: 0.4, damp: 0.95 }]

/** Na Revisão a resposta se repete muito e a tela não espera: uma nota só, sem o gesto de duas. */
export const recallHits = (index: number, sure: boolean): Hit[] => [{ at: 0, freq: melodyNote(index), force: sure ? 0.6 : 0.46, damp: sure ? 0.05 : 0.4 }]
export const forgotHits = (): Hit[] => [{ at: 0, freq: NOTE.Fs4, force: 0.56, damp: 0.5 }]

/** Ki-VÓ-ra. O último som traz o acorde inteiro embaixo e um sopro que fica. */
export const signatureHits = (at = 0): Hit[] => [
  { at: at + SIGNATURE.ki, freq: NOTE.D5, force: 0.62, damp: 0.3, pan: -0.25 },
  { at: at + SIGNATURE.vo, freq: NOTE.A5, force: 0.9, breath: 0.2, hold: 0.26, pan: 0.2 },
  { at: at + SIGNATURE.ra, freq: NOTE.Fs5, force: 0.86, breath: 0.34, hold: 0.62 },
  { at: at + SIGNATURE.ra, freq: NOTE.A4, force: 0.6, breath: 0.2, hold: 0.55, pan: -0.3 },
  { at: at + SIGNATURE.ra + 0.012, freq: NOTE.D4, force: 0.66, breath: 0.16, hold: 0.5, pan: 0.3 },
]
/** O fim de uma prova que ainda não passou: fecha com calma, sem festa e sem castigo. */
export const restHits = (at = 0): Hit[] => [
  { at, freq: NOTE.Fs4, force: 0.56, damp: 0.15, pan: -0.2 },
  { at: at + 0.24, freq: NOTE.A4, force: 0.6, breath: 0.24, hold: 0.5, pan: 0.1 },
  { at: at + 0.252, freq: NOTE.D4, force: 0.5, breath: 0.14, hold: 0.45, pan: 0.2 },
]

export type SongStep = {
  /** O número do acerto (a nota), ou null para uma resposta que não entrou. */
  note: number | null
  /** Errou antes e acertou depois: a nota chega vinda de baixo. */
  recovered?: boolean
}

export const SONG_START = 0.1
/** Quantos segundos entre duas notas: poucas respostas respiram, muitas viram um corrido. Nunca passa de ~2 s. */
export const songStep = (count: number) => Math.min(0.19, Math.max(0.062, 1.95 / Math.max(1, count)))
/** Quando cada resposta toca, e quando o motivo entra. */
export function songTimes(count: number) {
  const step = songStep(count)
  return { step, at: Array.from({ length: count }, (_, i) => SONG_START + i * step), end: SONG_START + count * step + 0.1 }
}

export function songHits(steps: SongStep[], ending: 'signature' | 'rest' = 'signature'): Hit[] {
  const { at, end } = songTimes(steps.length)
  const hits = steps.flatMap((step, i): Hit[] => {
    const pan = steps.length > 1 ? (i / (steps.length - 1)) * 1.2 - 0.6 : 0
    if (step.note === null) return [{ at: at[i], freq: NOTE.Fs4, force: 0.36, damp: 0.6, pan }]
    // A roda da melodia respira: a primeira de cada quatro pesa um pouco mais.
    const force = i % 4 === 0 ? 0.7 : 0.56
    const main: Hit = { at: at[i], freq: melodyNote(step.note), force, damp: 0.1, pan }
    return step.recovered ? [{ at: at[i] - 0.03, freq: stepsFrom(melodyNote(step.note), -2), force: 0.3, damp: 0.5, pan }, main] : [main]
  })
  return [...hits, ...(ending === 'signature' ? signatureHits(end) : restHits(end))]
}

export const lengthOf = (hits: Hit[]) => Math.max(0, ...hits.map((hit) => hit.at + (hit.leaf ?? strikeSeconds(hit))))
