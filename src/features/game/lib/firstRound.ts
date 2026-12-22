import { hasCardAudio } from '@/lib/staticAudio'
import type { GameMode } from '@/types/database.types'

/**
 * A primeira rodada da vida do aluno mistura os formatos, em vez de repetir um só.
 *
 * Frase que ele já conheceu hoje é praticada de um jeito ativo: escolher, ouvir, escrever e falar, em
 * rodízio. Frase que ele nunca viu entra como flashcard, porque ninguém deve ser testado no que ainda
 * não foi apresentado.
 */
const FIRST_ROUND_ROTATION: GameMode[] = ['multiple_choice', 'listening', 'typing', 'speaking', 'listening']
/** Para frase sem gravação: ouvir e falar dependem de áudio, que não é gerado na hora aqui. */
const SILENT_ROTATION: GameMode[] = ['multiple_choice', 'typing']

/** Com estas frases já conhecidas, a rodada fica só nelas e cabe no primeiro dia. */
const FULL_ROUND_PHRASES = 5

type RoundCard = { id: string; audio_url?: string | null; english_phrase?: string | null }

export function buildFirstRound<T extends RoundCard>(
  cards: T[],
  seenCardIds: ReadonlySet<string>
): { cards: T[]; modes: Record<string, GameMode> } {
  const seen = cards.filter((card) => seenCardIds.has(card.id))
  // As demais frases do pack não se perdem: entram como frases novas na Revisão dos próximos dias.
  const unseen = seen.length >= FULL_ROUND_PHRASES ? [] : cards.filter((card) => !seenCardIds.has(card.id))
  const modes: Record<string, GameMode> = {}
  let silent = 0

  seen.forEach((card, index) => {
    modes[card.id] = hasCardAudio(card)
      ? FIRST_ROUND_ROTATION[index % FIRST_ROUND_ROTATION.length]
      : SILENT_ROTATION[silent++ % SILENT_ROTATION.length]
  })
  for (const card of unseen) modes[card.id] = 'flashcard'

  return { cards: [...seen, ...unseen], modes }
}
