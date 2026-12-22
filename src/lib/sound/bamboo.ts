/**
 * O instrumento do Kivora: um tubo de bambu afinado, tocado com uma baqueta macia.
 *
 * Nada aqui é gravação nem banco de som. Cada nota é calculada do jeito que o objeto soa: o tubo vibra em alguns modos
 * (o fundamental dobrado, porque bambu nunca é um círculo perfeito, e os modos altos e desafinados que dizem "madeira"),
 * o ar de dentro responde uma oitava acima, e a batida é um sopro curtíssimo de ruído que passa pelo corpo oco.
 *
 * Funções puras, sem navegador: o app toca estas amostras, os testes medem estas amostras.
 */

export type Strike = {
  /** Fundamental, em Hz. */
  freq: number
  /** Força da batida, de 0 a 1. Bater mais forte não só aumenta: abre os modos altos. */
  force?: number
  /** Mão no bambu: 0 deixa soar, 1 abafa quase tudo. */
  damp?: number
  /** Quanto de sopro (flauta de bambu) entra por baixo da nota, de 0 a 1. */
  breath?: number
  /** Quanto o sopro dura, em segundos. */
  hold?: number
}

/** [razão, amplitude, tempo até sumir (T60) em segundos num tubo de 600 Hz] */
const MODES = [
  [1, 1, 0.62],
  [1.0042, 0.34, 0.5],
  [2.012, 0.2, 0.3],
  [2.94, 0.3, 0.17],
  [5.31, 0.17, 0.075],
  [8.47, 0.09, 0.036],
] as const

/** O corpo oco: ressonâncias fixas, iguais em qualquer nota. São elas que fazem reconhecer o material. */
const BODY = [
  [1180, 0.2, 0.05],
  [2350, 0.13, 0.026],
] as const

const TAU = Math.PI * 2
const LN1000 = Math.log(1000)

/** Ruído repetível: a mesma nota sai sempre igual, no aparelho e no teste. */
export function noise(seed: number) {
  let state = (seed * 2654435761) >>> 0 || 1
  return () => {
    state ^= state << 13; state >>>= 0
    state ^= state >>> 17
    state ^= state << 5; state >>>= 0
    return state / 2147483648 - 1
  }
}

/** Soma um modo que decai, por recorrência: duas contas por amostra, sem chamar Math.sin a cada uma. */
function ring(out: Float32Array, rate: number, freq: number, level: number, t60: number, phase = 0) {
  if (freq > rate * 0.45) return
  const w = (TAU * freq) / rate
  const r = Math.exp(-LN1000 / (t60 * rate))
  const k = 2 * r * Math.cos(w)
  const rr = r * r
  let a = level * Math.sin(phase - w) / r
  let b = level * Math.sin(phase - 2 * w) / rr
  const end = Math.min(out.length, Math.ceil(t60 * 1.35 * rate))
  for (let i = 0; i < end; i++) {
    const y = k * a - rr * b
    out[i] += y
    b = a
    a = y
  }
}

export function strikeSeconds({ freq, damp = 0, breath = 0, hold = 0.5 }: Strike) {
  const ringing = 0.62 * Math.sqrt(600 / freq) * (1 - 0.82 * damp) * 1.35
  return Math.min(2.6, Math.max(0.14, ringing, breath > 0 ? hold + 0.5 : 0))
}

/** Uma nota inteira, em amostras. Começa e termina em zero. */
export function strike(note: Strike, rate: number): Float32Array<ArrayBuffer> {
  const { freq, force = 0.8, damp = 0, breath = 0, hold = 0.5 } = note
  const out = new Float32Array(Math.ceil(strikeSeconds(note) * rate))
  const scale = Math.sqrt(600 / freq) * (1 - 0.82 * damp)
  const open = 0.35 + 0.65 * force

  MODES.forEach(([ratio, level, t60], index) => {
    // Tubo comprido soa mais pela garganta que pelo grave: é o que mantém o erro audível no alto-falante do celular.
    const throat = index < 2 ? 1 : Math.max(1, 560 / freq) ** 3.4
    const bright = index < 2 ? 1 : open ** (index - 0.5) * throat
    ring(out, rate, freq * ratio, level * bright, t60 * scale, index * 0.4)
  })
  for (const [body, level, t60] of BODY) ring(out, rate, body * (0.94 + freq / 9000), level * open * (1 + damp * 0.9), t60, 0.3)

  // A batida: ruído filtrado que some em poucos milissegundos.
  const next = noise(Math.round(freq * 7 + force * 101))
  const tap = Math.ceil(0.02 * rate)
  const soft = Math.exp((-TAU * (1900 + 2600 * force)) / rate)
  let low = 0
  let slow = 0
  for (let i = 0; i < tap && i < out.length; i++) {
    low = low * soft + next() * (1 - soft)
    slow = slow * 0.93 + low * 0.07
    out[i] += (low - slow) * 1.15 * open * Math.exp(-i / (0.0036 * rate))
  }

  if (breath > 0) {
    // O sopro entra devagar, depois da batida, e a nota ganha ar em vez de volume.
    const air = noise(Math.round(freq))
    const w = (TAU * freq) / rate
    const pole = 0.994
    const k = 2 * pole * Math.cos(w)
    let a = 0
    let b = 0
    for (let i = 0; i < out.length; i++) {
      const t = i / rate
      const rise = t < 0.09 ? 0.5 - 0.5 * Math.cos((Math.PI * t) / 0.09) : 1
      const fall = t < hold ? 1 : Math.exp(-(t - hold) / 0.11)
      const sway = ((freq * 0.0035) / 4.6) * Math.sin(TAU * 4.6 * t) * Math.min(1, t / 0.35)
      const y = air() * 0.012 + k * a - pole * pole * b
      b = a
      a = y
      const tone = Math.sin(w * i + sway) + 0.16 * Math.sin(2 * w * i) + 0.05 * Math.sin(3 * w * i)
      out[i] += breath * rise * fall * (tone * 0.3 + y * 0.34)
    }
  }

  // Entra em 1,2 ms e sai em 12 ms: sem estalo nas pontas.
  const fadeIn = Math.ceil(0.0012 * rate)
  const fadeOut = Math.ceil(0.012 * rate)
  for (let i = 0; i < fadeIn; i++) out[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fadeIn)
  for (let i = 0; i < fadeOut; i++) out[out.length - 1 - i] *= i / fadeOut
  const level = force ** 1.25 * 0.5
  for (let i = 0; i < out.length; i++) out[i] *= level
  return out
}

/** Uma folha caindo: sopro de ar com o balanço da queda, quase nada. */
export function leafAir(seconds: number, rate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.ceil(seconds * rate))
  const next = noise(77)
  let low = 0
  let slow = 0
  for (let i = 0; i < out.length; i++) {
    const p = i / out.length
    const sway = 0.55 + 0.45 * Math.sin(p * Math.PI * 4 - 0.6)
    const cut = Math.exp((-TAU * (1500 + 1500 * sway)) / rate)
    low = low * cut + next() * (1 - cut)
    slow = slow * 0.9 + low * 0.1
    out[i] = (low - slow) * Math.sin(Math.PI * p) ** 1.4 * sway * 0.16
  }
  return out
}

/** O lugar onde ele toca: um quarto pequeno, de madeira. Dois canais diferentes, para o som ter largura no fone. */
export function room(rate: number): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const make = (seed: number, taps: number[]) => {
    const out = new Float32Array(Math.ceil(0.5 * rate))
    const next = noise(seed)
    let low = 0
    let slow = 0
    for (let i = 0; i < out.length; i++) {
      const t = i / rate
      // Os agudos morrem antes, como em qualquer lugar com madeira e gente.
      const cut = Math.exp((-TAU * (4200 * Math.exp(-t * 5) + 700)) / rate)
      low = low * cut + next() * (1 - cut)
      slow = slow * 0.975 + low * 0.025
      out[i] = (low - slow) * Math.exp(-t / 0.085) * Math.min(1, t / 0.012) * 0.24
    }
    for (const [index, ms] of taps.entries()) out[Math.round((ms / 1000) * rate)] += 0.17 * 0.72 ** index
    for (let i = 0; i < 400; i++) out[out.length - 1 - i] *= i / 400
    return out
  }
  return [make(11, [7.3, 13.1, 21.7]), make(29, [8.9, 11.6, 24.1])]
}
