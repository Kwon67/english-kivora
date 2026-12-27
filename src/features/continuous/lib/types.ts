/** Os jeitos de praticar uma frase no modo contínuo, do mais guiado ao que mais pede da pessoa. Repetir em voz alta vem cedo: a frase está na tela e no ouvido. */
export const LADDER = ['escolha', 'falar', 'completar', 'montar', 'ouvir', 'sentido', 'ingles'] as const
export type PracticeFormat = (typeof LADDER)[number]

export type ContinuousPhrase = {
  id: string
  packId: string
  english: string
  portuguese: string
  accepted: string[]
  audioUrl: string | null
  /** Tem gravação de verdade: sem ela, ouvir e falar ficam de fora. */
  audio: boolean
  /** Escapou na última vez, ou vive escapando. */
  shaky: boolean
  /** Já está na hora na Revisão: acertar aqui vale lá. */
  due: boolean
  /** Dias que ela já aguenta na memória. */
  strength: number
  practicedToday?: boolean
}

export type LessonOffer = {
  packId: string
  name: string
  /** Frases que a pessoa ainda não conheceu, na ordem da lição. */
  fresh: ContinuousPhrase[]
  total: number
  started: boolean
}

export type LessonLimit = {
  doneToday: number
  /** Quantas lições novas cabem hoje. */
  allowed: number
  /** Frases que a Revisão de amanhã já tem. */
  load: number
  /** Por que não há lição nova agora. */
  closed: 'limit' | 'full' | 'level-done' | 'unavailable' | null
}

export type ExamInvite = { level: string; reason: 'lessons-done' | 'ready' }

export type ContinuousOffer = { lesson: LessonOffer | null; limit: LessonLimit; exam: ExamInvite | null; names: string[] }

export type ContinuousSave = {
  /** Frases novas apresentadas. */
  met: string[]
  missed: string[]
  /** Acertadas de primeira em três jeitos diferentes hoje. */
  mastered: string[]
  /** Acertadas que já estavam vencidas na Revisão. */
  recalled: string[]
  lessonPackId?: string
}
