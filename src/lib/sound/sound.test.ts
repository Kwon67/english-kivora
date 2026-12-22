import { describe, expect, it } from 'vitest'
import { leafAir, room, strike } from './bamboo'
import * as score from './score'
import { examSong, lessonSong, MAX_STEPS, recordAnswer, reviewSong, SONG_STAGE, songCanes, type Answered } from './song'

const RATE = 44100
/** O mesmo ganho de saída do player. */
const MASTER = 0.2

function mix(hits: score.Hit[]) {
  const out = new Float32Array(Math.ceil((score.lengthOf(hits) + 0.05) * RATE))
  for (const hit of hits) {
    const note = hit.leaf ? leafAir(hit.leaf, RATE) : strike(hit, RATE)
    const from = Math.round(hit.at * RATE)
    for (let i = 0; i < note.length; i++) out[from + i] += note[i] * MASTER
  }
  return out
}
const peak = (x: Float32Array) => x.reduce((top, v) => Math.max(top, Math.abs(v)), 0)
/** O trecho mais alto, em janelas de 100 ms. */
function loudest(x: Float32Array) {
  let top = 0
  for (let from = 0; from < x.length; from += 2205) {
    let sum = 0
    const to = Math.min(x.length, from + 4410)
    for (let i = from; i < to; i++) sum += x[i] * x[i]
    top = Math.max(top, Math.sqrt(sum / 4410))
  }
  return 20 * Math.log10(top)
}
/** O que sobra num alto-falante de celular: quase nada abaixo de uns 400 Hz. */
function onPhone(x: Float32Array) {
  let y = x
  for (let pass = 0; pass < 3; pass++) {
    const k = 1 / (1 + (2 * Math.PI * 400) / RATE)
    const out = new Float32Array(y.length)
    for (let i = 1; i < y.length; i++) out[i] = k * (out[i - 1] + y[i] - y[i - 1])
    y = out
  }
  return y
}

const song = Array.from({ length: 10 }, (_, note) => ({ note, recovered: note === 3 }))
const cues: Record<string, score.Hit[]> = {
  acerto: score.rightHits(0), 'acerto agudo': score.rightHits(11, 4), quase: score.nearHits(), erro: score.wrongHits(),
  lembrei: score.recallHits(2, true), 'de novo': score.forgotHits(), motivo: score.signatureHits(), 'música': score.songHits(song), 'prova que não passou': score.songHits(song, 'rest'),
}

describe('o bambu', () => {
  it('começa e termina em silêncio, sem estalo', () => {
    for (const hits of Object.values(cues)) for (const hit of hits) {
      const note = hit.leaf ? leafAir(hit.leaf, RATE) : strike(hit, RATE)
      expect(Math.abs(note[0])).toBeLessThan(1e-3)
      expect(Math.abs(note[note.length - 1])).toBeLessThan(1e-3)
      expect(note.every(Number.isFinite)).toBe(true)
    }
    for (const side of room(RATE)) expect(Math.abs(side[side.length - 1])).toBeLessThan(1e-3)
  })

  it('nunca estoura, com folga para o eco e para a voz', () => {
    for (const [name, hits] of Object.entries(cues)) expect(peak(mix(hits)), name).toBeLessThan(0.5)
  })

  it('mantém acerto, quase e erro no mesmo volume, e a conclusão acima deles', () => {
    const answers = ['acerto', 'acerto agudo', 'quase', 'erro'].map((name) => loudest(mix(cues[name])))
    expect(Math.max(...answers) - Math.min(...answers)).toBeLessThan(4)
    const finale = loudest(mix(cues.motivo))
    expect(finale).toBeGreaterThan(Math.max(...answers))
    expect(finale - Math.max(...answers)).toBeLessThan(8)
  })

  it('continua audível no alto-falante do celular', () => {
    for (const name of ['acerto', 'quase', 'erro', 'motivo']) {
      expect(loudest(onPhone(mix(cues[name]))) - loudest(mix(cues[name])), name).toBeGreaterThan(-9)
    }
  })
})

describe('a partitura', () => {
  it('anda por uma melodia: acertos seguidos não repetem a mesma nota', () => {
    for (let i = 0; i < 40; i++) expect(score.melodyNote(i)).not.toBe(score.melodyNote(i + 1))
  })

  it('cabe em poucos segundos, com 3 ou com 24 frases', () => {
    for (const count of [1, 3, 10, MAX_STEPS]) {
      const { at, end } = score.songTimes(count)
      expect(at).toHaveLength(count)
      expect(end + score.SIGNATURE.ra).toBeLessThan(2.8)
      expect(at.every((time) => time < end)).toBe(true)
    }
  })
})

describe('a música da sessão', () => {
  it('na lição, segue a ordem dos acertos e sabe quem tropeçou antes', () => {
    expect(lessonSong({ correctIds: ['a', 'b', 'c', 'b'], missedIds: ['b', 'b'], correct: 4 })).toEqual([
      { note: 0, recovered: false }, { note: 1, recovered: true }, { note: 2, recovered: false },
    ])
  })
  it('nos pares, que não dizem qual frase foi, conta os acertos', () => {
    expect(lessonSong({ correctIds: [], missedIds: ['x'], correct: 3 })).toHaveLength(3)
    expect(lessonSong({ correctIds: [], missedIds: ['x'], correct: 0 })).toEqual([])
  })
  it('na prova, a questão errada fica quieta e a melodia segue', () => {
    expect(examSong([true, false, true])).toEqual([{ note: 0 }, { note: null }, { note: 1 }])
  })
  it('na Revisão, vale o último resultado de cada frase', () => {
    let list: Answered[] = []
    for (const [id, ok] of [['a', true], ['b', false], ['c', false], ['b', true]] as const) list = recordAnswer(list, id, ok)
    expect(reviewSong(list)).toEqual([{ note: 0, recovered: false }, { note: 1, recovered: true }, { note: null }])
  })
  it('cabe no palco sem encostar um bambu no outro', () => {
    for (const count of [1, 5, 12, 60]) {
      const canes = songCanes(lessonSong({ correctIds: Array.from({ length: count }, (_, i) => `c${i}`), missedIds: [], correct: count }))
      expect(canes.length).toBeLessThanOrEqual(MAX_STEPS)
      canes.forEach((cane, i) => {
        expect(cane.x - cane.width / 2).toBeGreaterThanOrEqual(SONG_STAGE.left)
        expect(cane.x + cane.width / 2).toBeLessThanOrEqual(SONG_STAGE.right)
        if (i) expect(cane.x - canes[i - 1].x).toBeGreaterThan(cane.width)
      })
    }
  })
})
