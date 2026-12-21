import type { KivoraCharacterId } from '@/features/profile/characters/characters'

/** A line in English and what it means. The companion says one at a time; a tap brings the next. */
export type Phrase = { en: string; pt: string }

export type HomeMoment = 'risk' | 'review' | 'lesson' | 'done'

const BY_MOMENT: Record<HomeMoment, Phrase[]> = {
  risk: [{ en: 'One quick round?', pt: 'Uma rodada rápida?' }, { en: 'Keep your streak!', pt: 'Mantenha sua sequência!' }],
  review: [{ en: 'Let’s review!', pt: 'Vamos revisar!' }, { en: 'Do you remember these?', pt: 'Você lembra destas?' }],
  lesson: [{ en: 'Ready when you are.', pt: 'Quando você quiser.' }, { en: 'Something new today!', pt: 'Coisa nova hoje!' }],
  done: [{ en: 'All done. Nice work!', pt: 'Tudo feito. Bom trabalho!' }, { en: 'See you tomorrow!', pt: 'Até amanhã!' }],
}

/** Same hours as greetingFor, so the companion and the title always agree. */
export function companionPhrases(hour: number, moment: HomeMoment): Phrase[] {
  const hello: Phrase = hour >= 5 && hour < 12 ? { en: 'Good morning!', pt: 'Bom dia!' }
    : hour >= 12 && hour < 18 ? { en: 'Good afternoon!', pt: 'Boa tarde!' }
      : { en: 'Good evening!', pt: 'Boa noite!' }
  return [hello, ...BY_MOMENT[moment], { en: 'Step by step.', pt: 'Um passo de cada vez.' }]
}

/**
 * Who stands beside each way to practise. Each one carries what the place is about: the sloth reads, the penguin
 * wears headphones, the jaguar is fast. When the learner's own companion is one of them, an understudy steps in.
 */
export function practiceCast(companion: KivoraCharacterId): Record<'review' | 'talk' | 'blitz', KivoraCharacterId> {
  return {
    review: companion === 'preguica' ? 'gato' : 'preguica',
    talk: companion === 'pinguim' ? 'tucano' : 'pinguim',
    blitz: companion === 'onca' ? 'raposa' : 'onca',
  }
}
