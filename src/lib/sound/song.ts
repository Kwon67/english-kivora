import { noteHeight, type SongStep } from './score'

/** As respostas de uma sessão viram a música do fim: um passo por frase, na ordem em que elas foram acertadas. */

/** Mais que isto e o bambu vira cerca: sobra um exemplo espalhado da sessão inteira. */
export const MAX_STEPS = 24

function thin<T>(items: T[]) {
  if (items.length <= MAX_STEPS) return items
  return Array.from({ length: MAX_STEPS }, (_, i) => items[Math.round((i * (items.length - 1)) / (MAX_STEPS - 1))])
}

/** Da lição: os acertos na ordem, sabendo quais frases tropeçaram antes. `correct` cobre os jogos que não dizem qual frase foi. */
export function lessonSong({ correctIds, missedIds, correct }: { correctIds: string[]; missedIds: string[]; correct: number }): SongStep[] {
  const missed = new Set(missedIds)
  const ids = [...new Set(correctIds)]
  const steps = ids.length > 0
    ? ids.map((id, note): SongStep => ({ note, recovered: missed.has(id) }))
    : Array.from({ length: correct }, (_, note): SongStep => ({ note }))
  return thin(steps)
}

/** De uma prova: cada questão na sua ordem. A que não entrou fica baixa e quieta, e a melodia segue por cima dela. */
export function examSong(answers: boolean[]): SongStep[] {
  const steps: SongStep[] = []
  let note = 0
  for (const right of answers) steps.push({ note: right ? note++ : null })
  return thin(steps)
}

export type Answered = { id: string; ok: boolean; missed: boolean }
/** Da Revisão: a mesma frase pode voltar. Vale o último resultado, no lugar da primeira vez. */
export function recordAnswer(list: Answered[], id: string, ok: boolean): Answered[] {
  const seen = list.find((item) => item.id === id)
  if (!seen) return [...list, { id, ok, missed: !ok }]
  return list.map((item) => (item === seen ? { ...item, ok, missed: item.missed || !ok } : item))
}
export function reviewSong(list: Answered[]): SongStep[] {
  let note = 0
  return thin(list.map((item): SongStep => (item.ok ? { note: note++, recovered: item.missed } : { note: null })))
}

export const SONG_STAGE = { width: 342, height: 208, ground: 178, left: 16, right: 236, mate: 238 } as const

export type Cane = { x: number; width: number; height: number; kind: 'grown' | 'recovered' | 'low'; leafSide: 1 | -1 }

/** Onde fica cada bambu. A altura desenha a melodia: nota mais aguda, bambu mais alto. */
export function songCanes(steps: SongStep[]): Cane[] {
  const room = SONG_STAGE.right - SONG_STAGE.left
  const pitch = Math.min(31, room / Math.max(1, steps.length))
  const start = SONG_STAGE.left + (room - pitch * steps.length) / 2
  const width = Math.round(Math.min(18, pitch * 0.68) * 10) / 10
  return steps.map((step, i) => ({
    x: Math.round((start + pitch * (i + 0.5)) * 10) / 10,
    width,
    height: step.note === null ? 30 : Math.round(62 + noteHeight(step.note) * 74),
    kind: step.note === null ? 'low' : step.recovered ? 'recovered' : 'grown',
    // As pontas viram para dentro: nem folha cortada na borda, nem folha no rosto do personagem.
    leafSide: i === 0 ? 1 : i === steps.length - 1 ? -1 : i % 2 ? 1 : -1,
  }))
}
