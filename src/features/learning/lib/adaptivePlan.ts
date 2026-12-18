import { adaptiveModes } from '@/features/study/lib/studyQuality'
import { curriculumStage, stageGuidance, CURRICULUM_STAGE_LABELS, type CurriculumProgress, type CurriculumStage } from '@/features/curriculum/lib/curriculumDifficulty'
import { isCefrLevel, type CefrLevel } from '@/features/ai/lib/deckGeneration'
import { getCefrLevelWeight } from '@/features/cefr/lib/cefrLevels'

/** Keep the curriculum unlock, but adapt practice down to the demonstrated level. */
export function resolveAdaptiveStudyLevel(curriculumLevel: CefrLevel, estimatedLevel: CefrLevel | null): CefrLevel {
  const estimate = estimatedLevel ?? 'A1'
  return getCefrLevelWeight(estimate) < getCefrLevelWeight(curriculumLevel) ? estimate : curriculumLevel
}

export type ProblemPhraseRow = { cards: { english_phrase: string; packs?: { level?: string | null } | null } }

const COMMON_WORDS = new Set('a an the i you he she it we they my your our is am are was were be been to of in on at and or but do does did have has had can could would will should not no yes this that with for from'.split(' '))

/**
 * Lexical targets from the learner's recent errors; complete sentences would be
 * discarded by the provider's strict, privacy-conscious target-word filter.
 *
 * Errors made in a pack above the practice level are left out. A new A1 student who
 * tried an A2 present-continuous pack got "waiting, feeling, getting" as targets for
 * an A1 foundation plan whose guidance asks for present simple in six words; review
 * kept rejecting the cards and the plan failed on Dec 17 and 18. Those errors still
 * count as phrases to avoid repeating, just not as words to teach at this level.
 */
export function problemTargetWords(rows: ProblemPhraseRow[], practiceLevel: CefrLevel): string[] {
  const ceiling = getCefrLevelWeight(practiceLevel)
  return rows
    .filter((row) => {
      const level = row.cards.packs?.level
      return !level || !isCefrLevel(level) || getCefrLevelWeight(level) <= ceiling
    })
    .flatMap((row) => (row.cards.english_phrase.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) || [])
      .filter((word) => word.length > 2 && !COMMON_WORDS.has(word)))
}

export type AdaptiveSkill = 'vocabulary' | 'listening' | 'speaking' | 'reading' | 'writing'
export type AdaptiveExerciseMode = 'srs' | 'listening' | 'speaking' | 'reading' | 'writing'
export type AdaptiveLearningInput = {
  level: CefrLevel | null
  confidence?: number
  assessing?: boolean
  dailyGoalMinutes?: number | null
  interests?: string[]
  goals?: string[]
  problemWords?: string[]
  dueReviewCount?: number
  pendingNewCards?: number
  existingDailyActivities?: number
  skillSignals?: Array<{ skill: AdaptiveSkill; correct: number; total: number }>
  recentTopics?: string[]
  sequence?: number
  curriculumProgress?: CurriculumProgress
  curriculumTopic?: string | null
}

export type AdaptiveLearningPlan = {
  level: CefrLevel
  stage?: CurriculumStage
  maxWords?: number
  focus: AdaptiveSkill | 'foundation' | 'repair'
  topic: string
  objective: string
  cardCount: number
  targetWords: string[]
  exerciseModes: AdaptiveExerciseMode[]
  assignmentModes?: string[]
  dailyActivityLimit?: number
  reasons: string[]
  shouldGenerate: boolean
  generationBlockedReason?: 'review_backlog' | 'new_cards_pending' | 'daily_plan_ready'
  cefrGuidance: string
}

/** Product constraints for short, reusable practice cards, not a CEFR certification rubric. */
export const ADAPTIVE_LEVEL_LIMITS: Record<CefrLevel, { maxWords: number; maxCharacters: number; guidance: string; objective: string }> = {
  A1: { maxWords: 9, maxCharacters: 100, guidance: 'Frases de 3 a 7 palavras (máximo 9), uma ideia concreta, presente simples, perguntas básicas; sem idiomatismos opacos ou orações complexas.', objective: 'Entender e usar frases curtas para necessidades imediatas' },
  A2: { maxWords: 13, maxCharacters: 150, guidance: 'Frases curtas de até 13 palavras, situações familiares, passado simples, planos e pedidos; no máximo uma subordinada simples.', objective: 'Trocar informações e descrever situações familiares' },
  B1: { maxWords: 19, maxCharacters: 210, guidance: 'Até 19 palavras; relatos, planos, opiniões com motivos e conectivos comuns; vocabulário cotidiano em contexto.', objective: 'Relatar experiências e explicar opiniões com clareza' },
  B2: { maxWords: 25, maxCharacters: 280, guidance: 'Até 25 palavras; argumentação, hipóteses e nuances em situações reais. Estruturas complexas são um teto, nunca obrigatórias.', objective: 'Sustentar opiniões e compreender nuances em conversas e textos' },
  C1: { maxWords: 32, maxCharacters: 360, guidance: 'Até 32 palavras; registro, inferência, atenuação, colocação e significados implícitos. Evite linguagem artificialmente rebuscada.', objective: 'Interpretar intenções implícitas e ajustar precisão e registro' },
  C2: { maxWords: 40, maxCharacters: 450, guidance: 'Até 40 palavras; precisão idiomática, ambiguidade, ironia e sutileza estilística com contexto suficiente. Não faça da complexidade um fim.', objective: 'Interpretar e expressar distinções sutis com flexibilidade' },
}

const TOPICS: Record<string, string[]> = {
  everyday: ['Rotina e necessidades do dia a dia', 'Compras e escolhas no cotidiano', 'Pessoas, lugares e pequenas histórias', 'Resolver imprevistos do cotidiano'],
  travel: ['Pedir informações durante uma viagem', 'Hospedagem e necessidades no hotel', 'Restaurantes e experiências de viagem', 'Resolver um imprevisto em viagem'],
  work: ['Apresentações e conversas no trabalho', 'Combinar tarefas e prazos', 'Explicar ideias e dar feedback no trabalho', 'Negociar soluções em uma reunião'],
  conversation: ['Conhecer pessoas e manter uma conversa', 'Expressar preferências e fazer convites', 'Contar experiências e ouvir o outro', 'Discordar com respeito e esclarecer intenções'],
  grammar: ['Perguntas e respostas em situações reais', 'Descrever hábitos, acontecimentos e planos', 'Conectar ideias para explicar decisões', 'Escolher estruturas pelo significado desejado'],
  exam: ['Compreender a ideia central de um texto', 'Identificar detalhes e justificar respostas', 'Comparar argumentos e evidências', 'Resumir e expressar uma opinião fundamentada'],
  culture: ['Conversar sobre livros, filmes e música', 'Descrever personagens e acontecimentos', 'Interpretar opiniões e referências culturais', 'Discutir escolhas e intenções de um autor'],
  reading: ['Acompanhar uma pequena história', 'Entender descrições e relações entre ideias', 'Interpretar intenção e ponto de vista', 'Explorar o significado de trechos de livros'],
}

const SKILL_LABELS: Record<AdaptiveSkill, string> = {
  vocabulary: 'vocabulário', listening: 'escuta', speaking: 'fala', reading: 'leitura', writing: 'escrita',
}

function boundedCount(value: number | undefined, max = 10_000): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value!))) : 0
}

/** Only short lexical difficulties go to the provider; never names, profile prose or transcripts. */
export function sanitizeAdaptiveTargetWords(words: string[] = []): string[] {
  return [...new Set(words
    .filter((word) => typeof word === 'string')
    .map((word) => word.trim())
    .filter((word) => word.length >= 2 && word.length <= 36 && /^[a-z]+(?:[' -][a-z]+){0,2}$/.test(word))
    .filter((word) => !/\b(system|assistant|prompt|password|apikey|ignore|instructions)\b/.test(word)))]
    .slice(0, 5)
}

export function buildAdaptiveLearningPlan(input: AdaptiveLearningInput): AdaptiveLearningPlan {
  // The planner never awards a level. It uses the assessment or starts conservatively at A1.
  const level = isCefrLevel(input.level) ? input.level : 'A1'
  const confidence = Math.min(100, boundedCount(input.confidence ?? 0, 100))
  const provisional = !input.level || input.assessing === true || confidence < 60
  const due = boundedCount(input.dueReviewCount)
  const pending = boundedCount(input.pendingNewCards)
  const minutes = input.dailyGoalMinutes && Number.isFinite(input.dailyGoalMinutes)
    ? Math.min(60, Math.max(5, input.dailyGoalMinutes)) : 10
  const baseCount = minutes <= 5 ? 4 : 8
  const remainingActivities = Math.max(0, (minutes <= 5 ? 2 : 3) - boundedCount(input.existingDailyActivities))
  const sequence = boundedCount(input.sequence, 1_000_000)
  const targetWords = sanitizeAdaptiveTargetWords(input.problemWords)
  const signals = (input.skillSignals ?? [])
    .filter((signal) => signal.skill in SKILL_LABELS && Number.isFinite(signal.total) && signal.total >= 6 && Number.isFinite(signal.correct))
    .map((signal) => ({ ...signal, accuracy: Math.max(0, Math.min(signal.total, signal.correct)) / signal.total }))
    .sort((a, b) => a.accuracy - b.accuracy)
  const weakest = signals[0]
  const stage = curriculumStage(input.curriculumProgress, weakest?.accuracy)
  const difficulty = stageGuidance(level, stage)
  const rotatedSkill = (['listening', 'speaking', 'reading', 'writing'] as const)[sequence % 4]
  const focus: AdaptiveLearningPlan['focus'] = weakest && weakest.accuracy < 0.8 ? weakest.skill
    : targetWords.length > 0 ? 'repair'
      : provisional ? 'foundation' : rotatedSkill

  // These are IDs from onboarding, not arbitrary instructions or personal account data.
  const tracks = [...new Set([...(input.interests ?? []), ...(input.goals ?? [])])]
    .filter((id) => Object.hasOwn(TOPICS, id))
  const track = tracks[sequence % Math.max(tracks.length, 1)] ?? 'everyday'
  const candidates = TOPICS[track]
  const recent = new Set(input.recentTopics ?? [])
  const rotated = candidates.map((_, index) => candidates[(index + Math.floor(sequence / Math.max(tracks.length, 1))) % candidates.length])
  const topic = input.curriculumTopic || rotated.find((candidate) => !recent.has(candidate)) || rotated[0]
  const generationBlockedReason = due >= 20 ? 'review_backlog' as const
    : pending >= baseCount ? 'new_cards_pending' as const
      : remainingActivities === 0 ? 'daily_plan_ready' as const : undefined
  const cardCount = generationBlockedReason ? 0 : Math.min(baseCount, due >= 10 || targetWords.length >= 4 ? 4 : baseCount)
  const focusMode = focus === 'foundation' || focus === 'repair' || focus === 'vocabulary' ? 'srs' : focus
  const exerciseModes = [...new Set<AdaptiveExerciseMode>([focusMode, 'srs', 'listening', 'speaking', 'reading', 'writing'])]
  const reasons = [
    provisional
      ? `Nível de trabalho ${level}; ainda precisamos de evidências para confirmar sua proficiência.`
      : `Conteúdo calibrado para ${level}, com base no nivelamento e nas atividades registradas.`,
    `${CURRICULUM_STAGE_LABELS[stage]} do ${level}: a dificuldade acompanha as lições concluídas e o desempenho recente.`,
    ...(targetWords.length ? [`Novos contextos para ${targetWords.length} dificuldade${targetWords.length === 1 ? '' : 's'} recente${targetWords.length === 1 ? '' : 's'}.`] : []),
    ...(weakest && weakest.accuracy < 0.8 ? [`Prioridade em ${SKILL_LABELS[weakest.skill]}: ${Math.round(weakest.accuracy * 100)}% de acerto em ${Math.floor(weakest.total)} respostas recentes.`] : []),
    generationBlockedReason === 'review_backlog' ? 'Revise o conteúdo acumulado antes de acrescentar frases.'
      : generationBlockedReason === 'new_cards_pending' ? 'Você já tem frases novas prontas para praticar.'
        : generationBlockedReason === 'daily_plan_ready' ? 'As atividades já atribuídas completam a carga de hoje.'
          : `${cardCount} frases novas para uma meta de ${minutes} minutos por dia.`,
  ]
  const assignmentModes = adaptiveModes(['multiple_choice', 'listening', 'speaking', 'typing'], input.skillSignals ?? [], sequence, remainingActivities)
  return {
    level, stage, maxWords: difficulty.maxWords, focus, topic, assignmentModes, dailyActivityLimit: minutes <= 5 ? 2 : 3,
    objective: `${ADAPTIVE_LEVEL_LIMITS[level].objective}${focus === 'repair' ? ', recuperando dificuldades em novos contextos' : ''}.`,
    cardCount, targetWords, exerciseModes, reasons,
    shouldGenerate: generationBlockedReason === undefined,
    ...(generationBlockedReason ? { generationBlockedReason } : {}),
    cefrGuidance: `${ADAPTIVE_LEVEL_LIMITS[level].guidance} Etapa: ${CURRICULUM_STAGE_LABELS[stage]}. ${difficulty.guidance} Nesta etapa use no máximo ${difficulty.maxWords} palavras. Aumente a complexidade gradualmente ao longo do conjunto, mantendo o teto do nível.`,
  }
}
