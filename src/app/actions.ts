'use server'

import { randomUUID } from 'crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import {
  buildAssignmentStatus,
  getAssignmentDeadline,
  parseAssignmentStatus,
} from '@/features/game/lib/assignmentStatus'
import {
  DEFAULT_REVIEW_SESSION_CARD_LIMIT,
  getReviewQueueForUser,
} from '@/features/review/lib/reviewQueue'
import { getAppDateString } from '@/lib/timezone'
import {
  buildScheduledReviewStatus,
  isPlayableAssignmentGameMode,
  isScheduledReviewDue,
  parseScheduledReviewStatus,
} from '@/features/review/lib/reviewSchedules'
import {
  mergeAcceptedTranslations,
  parseAcceptedTranslationsInput,
  splitPrimaryAndAcceptedTranslations,
} from '@/features/cards/lib/cardTranslations'
import { analyzeImportCards } from '@/features/cards/lib/importCards'
import { AI_MODELS, createGroqChatCompletion } from '@/features/ai/lib/groq'
import { parseGeneratedCards } from '@/features/ai/lib/deckGeneration'
import { issueTutorAudioPermit } from '@/lib/tutorAudioPermit'
import { privateCardAudioUrl } from '@/lib/voices'
import { parseTtsVoice } from '@/lib/tts'
import { z } from 'zod'

import { resolveLoginEmail } from '@/features/auth/lib/resolveLoginEmail'
import { SIGNUP_MIN_PASSWORD_LENGTH } from '@/features/auth/lib/signupValidation'
import { isPasswordPwned, PWNED_PASSWORD_MESSAGE } from '@/features/auth/lib/pwnedPassword'
import {
  getStandardAuthError,
  getClientIp,
  getSecurityBlock,
  hashSecurityValue,
  isRateLimited,
  peekRateLimit,
  recordSecurityEvent,
} from '@/features/security/lib/security'
import { isBlitzTableMissingError } from '@/features/blitz/lib/blitzTable'
import { getTutorScenario } from '@/features/tutor/lib/scenarios'
import { getProAccess, PRO_REQUIRED_ERROR } from '@/features/billing/lib/proGate'
import { parseTutorReply } from '@/features/tutor/lib/tutorReply'
import { recordCefrInteraction, setManualCefrLevel } from '@/features/cefr/lib/cefrAssessment'
import { getLearnerCefrProfile } from '@/features/cefr/lib/learnerLevel'
import { buildBlitzAiPrompt } from '@/features/blitz/lib/blitzAiPrompt'
import {
  isLearnerCefrLevel,
  type LearnerCefrLevel,
} from '@/features/cefr/lib/cefrLevels'
import {
  blitzLevelCeiling,
  blitzLevelsInScope,
  filterToLevelScope,
} from '@/features/blitz/lib/blitzLevelScope'
import { selectBlitzPackPool } from '@/features/blitz/lib/blitzPackPool'
import { rankCards } from '@/features/learning/lib/cardIntelligence'
import { BLITZ_DIALOGUE_PHRASES, blitzVerbPackPriority } from '@/features/blitz/lib/blitzDialogue'
import { blitzPhraseWordCount, buildBalancedBlitzDeck, isSuitableNewBlitzPhrase } from '@/features/blitz/lib/blitzDeck'
import { BLITZ_PRIORITY_REVIEW_LIMIT, isBlitzPriorityMiss, type BlitzReviewAttempt } from '@/features/blitz/lib/blitzReviewPriority'
import { collectCardSignals } from '@/features/learning/lib/learnerSignals'
import { updateStreak } from '@/features/streak/lib/streak'
import type { Card } from '@/types/database.types'

export type GamificationStats = {
  type: 'game' | 'review' | 'blitz'
  gameMode?: string
  accuracy?: number
  correct?: number
  wrong?: number
  streak?: number
  blitzScore?: number
  maxCombo?: number
}

export type GamificationResult = {
  unlockedBadges: { name: string; icon_name: string | null }[]
  questsCompleted: string[]
}

function isAssignmentsStatusCheckError(error: unknown) {
  return Boolean(
    error &&
    typeof error === 'object' &&
    'message' in error &&
    typeof (error as { message?: unknown }).message === 'string' &&
    (error as { message: string }).message.includes('assignments_status_check')
  )
}

/**
 * Creates or removes a member account here on the server, with the service role key that only
 * the server holds. This used to go through a Supabase Edge Function protected by a shared secret
 * in a request header; doing it here removes that secret and that public endpoint altogether.
 * Callers have already checked that the person asking is an admin.
 */
async function callAdminManageUser(
  payload: { action: 'create'; username: string; password: string } | { action: 'delete'; userId: string }
): Promise<ActionResult> {
  const admin = createAdminClient()
  if (!admin) return { success: false, error: 'Serviço administrativo indisponível.' }

  if (payload.action === 'create') {
    const username = payload.username.toLowerCase()
    const email = `${username}@kivora.com`
    const { data: existing, error: lookupError } = await admin
      .from('profiles').select('id').eq('username', username).maybeSingle()
    if (lookupError) return { success: false, error: 'Não foi possível conferir o nome de usuário.' }
    if (existing) return { success: false, error: 'Nome de usuário já existe' }

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password: payload.password,
      email_confirm: true,
      user_metadata: { username },
    })
    if (createError || !created?.user) {
      return { success: false, error: createError?.message || 'Não foi possível criar a conta.' }
    }
    // New accounts are always members; the role never comes from anything the browser sends.
    const { error: profileError } = await admin.from('profiles').upsert(
      { id: created.user.id, email, username, role: 'member' },
      { onConflict: 'id' },
    )
    if (profileError) {
      await admin.auth.admin.deleteUser(created.user.id)
      return { success: false, error: 'Não foi possível criar o perfil do membro.' }
    }
    return { success: true }
  }

  // Checked again here, with the service role, right before the account is removed.
  const { data: target, error: targetError } = await admin
    .from('profiles').select('role').eq('id', payload.userId).maybeSingle()
  if (targetError || !target) return { success: false, error: 'Não foi possível confirmar o membro.' }
  if (target.role === 'admin') return { success: false, error: 'Não é possível remover um administrador' }

  const { error: deleteError } = await admin.auth.admin.deleteUser(payload.userId)
  if (deleteError) return { success: false, error: deleteError.message || 'Não foi possível remover o membro.' }
  return { success: true }
}

// --- Security Helper ---
async function requireAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Não autenticado')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'admin') {
    throw new Error('Acesso negado: Requer privilégios de administrador')
  }

  /**
   * `supabase` continua sujeito à RLS: serve para tudo que o admin faz em nome dele mesmo.
   * `adminSupabase` ignora a RLS e existe para o que um admin faz SOBRE OUTRAS PESSOAS —
   * criar missão para um aluno, por exemplo. Nesses casos não há política possível baseada em
   * auth.uid(), porque a linha pertence a outro usuário; a autorização é a checagem de papel
   * logo acima. Use-o só depois dessa checagem, e só quando a operação for legitimamente
   * administrativa.
   */
  // Sem a chave de serviço as ações administrativas não têm como funcionar. Falhar aqui, alto,
  // é melhor do que deixar cada chamada descobrir sozinha com um null no meio do caminho.
  const adminSupabase = createAdminClient()
  if (!adminSupabase) {
    throw new Error('Configuração ausente: SUPABASE_SERVICE_ROLE_KEY é necessária para ações administrativas.')
  }

  return { supabase, adminSupabase, user }
}

// --- Validation Schemas ---
const CefrPackLevelSchema = z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'])

const PackSchema = z.object({
  name: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  description: z.string().optional(),
  level: CefrPackLevelSchema.optional(),
})

const PackVisibilitySchema = z.enum(['private', 'public']).default('public')

const CardSchema = z.object({
  pack_id: z.string().min(1, 'Pack é obrigatório'),
  en: z.string().min(1, 'Inglês é obrigatório'),
  pt: z.string().min(1, 'Português é obrigatório'),
  accepted_translations: z.string().optional(),
  order_index: z.number().int().default(0),
})

const GameResultSchema = z.object({
  clientSessionId: z.string().uuid().optional(),
  packId: z.string().uuid('Pack inválido'),
  assignmentId: z.string().uuid('Tarefa inválida'),
  correct: z.number().int().min(0).max(500),
  wrong: z.number().int().min(0).max(500),
  streakMax: z.number().int().min(0).max(500),
  status: z.enum(['completed', 'incomplete']).optional(),
  errorLog: z
    .array(z.object({
      cardId: z.string().uuid('Card inválido'),
      timestamp: z.string().datetime('Data inválida'),
    }))
    .max(500)
    .optional(),
  /** Cards acertados, para o SRS creditar os que estavam vencidos (ver gameSrsSync.ts). */
  correctCardIds: z.array(z.string().uuid('Card inválido')).max(500).optional(),
  /**
   * O modo que de fato rodou. Só um valor é aceito e só faz efeito em atividade de FALA: sem
   * reconhecimento de voz o cliente cai para escuta (speechSupport.ts), e a evidência precisa
   * dizer isso — gravar como fala uma sessão que foi de escuta mentiria para o estimador de nível.
   * 'flashcard' é a primeira rodada, com formatos misturados: não conta como evidência de habilidade.
   */
  playedMode: z.enum(['listening', 'flashcard']).optional(),
  latencyLog: z
    .array(z.object({
      cardId: z.string().uuid('Card inválido'),
      latencyMs: z.number().int().min(0).max(10 * 60 * 1000),
    }))
    .max(500)
    .optional(),
})

const BlitzReviewAttemptSchema = z.object({
  cardId: z.string().uuid(),
  mode: z.enum(['typing', 'listening']),
  answer: z.string().trim().min(1).max(500),
})

const BlitzRunSchema = z.object({
  score: z.number().int().min(0).max(1_000_000),
  maxCombo: z.number().int().min(0).max(10_000),
  cardsAnswered: z.number().int().min(0).max(10_000),
  durationMs: z.number().int().min(0).max(3_600_000),
  /** Cards acertados na partida; o SRS credita só os que já estavam vencidos. */
  correctCardIds: z.array(z.string().uuid()).max(500).optional(),
  reviewAttempts: z.array(BlitzReviewAttemptSchema).max(BLITZ_PRIORITY_REVIEW_LIMIT).optional(),
})

const BlitzAiCardSchema = z.object({
  en: z.string().trim().min(1).max(200),
  pt: z.string().trim().min(1).max(240),
})

const SaveBlitzAiPackSchema = z.object({
  name: z.string().trim().min(3).max(80),
  description: z.string().trim().max(280).optional(),
  level: z.enum(['A1', 'A2', 'B1', 'B2']).optional(),
  cards: z.array(BlitzAiCardSchema).min(2).max(50),
})

export type BlitzAiPackDraft = {
  name: string
  description: string
  level?: LearnerCefrLevel
  cards: Array<{ en: string; pt: string }>
}

type ActionResult = {
  success: boolean
  error?: string
}

export async function loginAction(prevState: unknown, formData: FormData) {
  try {
    const ip = await getClientIp()
    
    // Rate limit login attempts: 5 attempts per 15 minutes
    const limited = await isRateLimited('login', ip, 5, 900)
    if (limited) {
      return { error: 'Muitas tentativas de login. Por favor, aguarde alguns minutos.' }
    }

    const supabase = await createClient()

    const username = (formData.get('username') as string)?.trim()?.toLowerCase()
    const password = formData.get('password') as string

    if (!username || !password) {
      return { error: 'Usuário e senha são obrigatórios' }
    }

    const email = await resolveLoginEmail(username)
    if (!email) {
      return { error: 'Usuário e senha são obrigatórios' }
    }

    const { error, data } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      console.error('Login error:', error.message)
      return { error: getStandardAuthError() }
    }

    if (!data.user) {
      return { error: 'Erro ao obter dados do usuário' }
    }

    // Check user role
    const { error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .single()

    if (profileError) {
      console.error('Profile error:', profileError.message)
    }

    revalidatePath('/', 'layout')

    // Check if user has MFA enabled
    const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors()
    
    if (factorsError) {
      console.error('MFA factors error:', factorsError.message)
    }

    const isMFAEnabled = factors && factors.all.length > 0 && factors.all.some((f: { status: string }) => f.status === 'verified')

    if (isMFAEnabled) {
      // If MFA is enabled, we are at aal1. Need to redirect to challenge page for aal2.
      return { success: true, redirectUrl: '/login/mfa' }
    }

    // Always redirect to home after login if no MFA
    return { success: true, redirectUrl: '/home' }
  } catch (err: unknown) {
    console.error('Unexpected error in loginAction:', err instanceof Error ? err.message : err)
    return { error: 'Erro inesperado no servidor.' }
  }
}

export async function logoutAction() {
  try {
    const supabase = await createClient()
    const { error } = await supabase.auth.signOut()
    if (error) return { error: 'Não foi possível sair. Tente novamente.' }
  } catch {
    return { error: 'Não foi possível sair. Verifique sua conexão e tente novamente.' }
  }
  revalidatePath('/', 'layout')
  redirect('/login')
}

export async function submitGameResult(data: {
  clientSessionId?: string
  packId: string
  assignmentId: string
  correct: number
  wrong: number
  streakMax: number
  status?: 'completed' | 'incomplete'
  errorLog?: { cardId: string; timestamp: string }[]
  correctCardIds?: string[]
  playedMode?: 'listening' | 'flashcard'
  /**
   * Aceito e IGNORADO. Alimentava a heurística de latência do agendador, que foi removida —
   * limite fixo de 5s não serve para frases inteiras. Continua no contrato para não rejeitar
   * payload de cliente antigo; `latencyMs` segue vivo e útil no bônus de velocidade do Blitz.
   */
  latencyLog?: { cardId: string; latencyMs: number }[]
}) {
  const validated = GameResultSchema.safeParse(data)
  if (!validated.success) {
    throw new Error('Resultado inválido')
  }

  const result = validated.data
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Não autenticado')

  const { data: assignment, error: assignmentError } = await supabase
    .from('assignments')
    .select('id,user_id,pack_id,status,game_mode,reward_badge_id')
    .eq('id', result.assignmentId)
    .eq('user_id', user.id)
    .single()

  if (assignmentError || !assignment) {
    throw new Error(assignmentError?.message || 'Tarefa não encontrada')
  }

  if (assignment.pack_id !== result.packId) {
    throw new Error('Tarefa inválida para este pack')
  }

  const { data: packCards, error: packCardsError } = await supabase
    .from('cards')
    .select('id')
    .eq('pack_id', assignment.pack_id)
    .limit(500)

  if (packCardsError || !packCards?.length) throw new Error('Não foi possível confirmar os cards da atividade.')
  const packCardCount = packCards.length

  const answerLimit = Math.max(1, Math.min(packCardCount ?? 500, 500))
  const correct = Math.min(result.correct, answerLimit)
  const streakMax = Math.min(result.streakMax, answerLimit)
  const packCardIds = new Set(packCards.map((card) => card.id))
  const errorLog = (result.errorLog ?? []).filter((entry) => packCardIds.has(entry.cardId))
  // Os jogos repetem o card errado até acertar, então uma sessão perfeita em acertos
  // ainda pode ter erros. Antes o limite era "cards do pack - acertos", o que zerava os
  // erros e deixava a sessão em 100% com erros listados embaixo.
  const wrong = Math.min(Math.max(result.wrong, errorLog.length), 500)

  const timingMeta = parseAssignmentStatus(assignment.status)
  const deadline = getAssignmentDeadline(timingMeta)
  const completedWithinTime =
    result.status === 'completed' && deadline
      ? new Date().getTime() <= new Date(deadline).getTime()
      : null

  const { saveGameSessionRecord } = await import('@/features/game/lib/saveGameSession')
  const savedSession = await saveGameSessionRecord(supabase, {
    ...(result.clientSessionId ? { id: result.clientSessionId } : {}),
    user_id: user.id, assignment_id: result.assignmentId, correct_answers: correct,
    wrong_answers: wrong, max_streak: streakMax,
  })
  const sessionData = { id: savedSession.id }

  // Insert fine-grained error logs
  if (!savedSession.existing && errorLog.length > 0 && sessionData?.id) {
    const errorInserts = errorLog.map(err => ({
      session_id: sessionData.id,
      user_id: user.id,
      card_id: err.cardId,
      created_at: err.timestamp
    }))

    // Non-blocking fire and forget for errors isn't the best practice, wait for it
    const { error: logsError } = await supabase.from('session_errors').insert(errorInserts)
    if (logsError) console.error('Erro ao salvar tracking de falhas:', logsError)
  }

  // --- SRS: erros e acertos da partida passam pelo MESMO agendador da revisão ---
  // Erro → escada de reaprendizagem (lapso conta, metade do intervalo sobrevive). Acerto → só
  // credita card que já estava vencido. Ver gameSrsSync.ts para o porquê de cada regra.
  if (!savedSession.existing) {
    const { syncGameAnswersToSrs } = await import('@/features/review/lib/gameSrsSync')
    const missedCardIds = [...new Set(errorLog.map((entry) => entry.cardId))]
    const correctCardIds = (result.correctCardIds ?? []).filter((cardId) => packCardIds.has(cardId))
    // O cast é o padrão do projeto contra TS2589 no cliente tipado do Supabase.
    await syncGameAnswersToSrs(supabase as unknown as Parameters<typeof syncGameAnswersToSrs>[0], {
      userId: user.id,
      packId: assignment.pack_id,
      missedCardIds,
      correctCardIds,
    })
  }

  // Mark assignment status
  const baseStatus = result.status || 'completed'
  const richStatus = buildAssignmentStatus({
    ...timingMeta,
    baseStatus,
    completedWithinTime,
    // Quem abre pela trilha uma lição que começou no modo contínuo está fazendo a lição de verdade: ela conta.
    extra: undefined,
  })

  let { error: updateError } = await supabase
    .from('assignments')
    .update({ status: richStatus })
    .eq('id', result.assignmentId)

  if (updateError && isAssignmentsStatusCheckError(updateError) && richStatus.includes('|')) {
    ; ({ error: updateError } = await supabase
      .from('assignments')
      .update({ status: baseStatus })
      .eq('id', result.assignmentId))
  }

  if (updateError) throw new Error(updateError.message)

  if (!savedSession.existing && baseStatus === 'completed' && correct + wrong > 0) {
    await updateStreak(user.id).catch(error => console.error('Erro ao atualizar sequência da lição:', error))
  }

  // A fala que caiu para escuta é registrada como escuta. O servidor só aceita esse rebaixamento
  // (nunca o contrário), para ninguém gravar evidência de fala sem ter falado.
  // 'flashcard' também é só rebaixamento: não vira evidência de habilidade nenhuma.
  const playedMode =
    result.playedMode === 'flashcard' ? 'flashcard'
      : assignment.game_mode === 'speaking' && result.playedMode === 'listening' ? 'listening' : assignment.game_mode

  // Evaluate Gamification
  if (!savedSession.existing) evaluateGamification(user.id, {
    type: 'game',
    gameMode: playedMode,
    accuracy: correct + wrong > 0 ? (correct / (correct + wrong)) * 100 : 0,
    correct,
    wrong,
    streak: streakMax
  }).catch(err => console.error('Erro na gamificação:', err))

  await recordCefrInteraction(supabase, user.id, result.packId, {
    correct, total: correct + wrong,
    gameMode: playedMode,
    evidenceId: `assignment:${assignment.id}`,
    // The entire pack is evidence only for a completed pass covering every card.
    // Partial sessions keep their score without pretending unplayed cards were seen.
    cardIds: result.status === 'completed' && correct + wrong === packCardCount ? packCards.map((card) => card.id) : [],
  }).catch(
    (err) => console.error('Erro ao atualizar nível CEFR (lição):', err)
  )

  revalidatePath('/home')
  revalidatePath('/continuar')
  revalidatePath('/history')
  revalidatePath('/admin/dashboard')
  revalidatePath(`/admin/members/${user.id}`)
}

// ===== ADMIN ACTIONS =====

export async function createPack(formData: FormData) {
  const { supabase, user } = await requireAdmin()

  const validated = PackSchema.safeParse({
    name: formData.get('name'),
    description: formData.get('description'),
    level: formData.get('difficulty'),
  })

  if (!validated.success) {
    return { error: validated.error.issues[0].message }
  }

  const visibility = PackVisibilitySchema.parse(formData.get('visibility') || 'public')
  const payload = {
    name: validated.data.name,
    description: validated.data.description || null,
    level: validated.data.level || null,
    is_public: visibility === 'public',
    owner_id: visibility === 'private' ? user.id : null,
  }
  const { error } = await supabase.from('packs').insert(payload)

  if (error) return { error: error.message }

  revalidatePath('/admin/packs')
  revalidatePath('/blitz')
  return { success: true }
}

export async function updatePack(id: string, formData: FormData) {
  const { supabase } = await requireAdmin()

  const validated = PackSchema.safeParse({
    name: formData.get('name'),
    description: formData.get('description'),
    level: formData.get('difficulty'),
  })

  if (!validated.success) {
    return { error: validated.error.issues[0].message }
  }

  const payload = {
    name: validated.data.name,
    description: validated.data.description || null,
    level: validated.data.level || null,
  }
  const { error } = await supabase
    .from('packs')
    .update(payload)
    .eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/admin/packs')
  return { success: true }
}

export async function setPacksFolderAction(packIds: string[], folderName: string | null) {
  const { supabase } = await requireAdmin()

  if (!packIds.length) {
    return { error: 'Nenhum pack selecionado.' }
  }

  const category = folderName?.trim() || null
  if (category && category.length > 60) {
    return { error: 'O nome da pasta deve ter no máximo 60 caracteres.' }
  }

  const { error } = await supabase
    .from('packs')
    .update({ category })
    .in('id', packIds)

  if (error) return { error: error.message }

  revalidatePath('/admin/packs')
  return { success: true }
}

export async function deletePack(id: string) {
  const { supabase } = await requireAdmin()

  const { error } = await supabase.from('packs').delete().eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/admin/packs')
  return { success: true }
}

export async function createCard(formData: FormData) {
  const { supabase } = await requireAdmin()

  const validated = CardSchema.safeParse({
    pack_id: formData.get('pack_id'),
    en: formData.get('en'),
    pt: formData.get('pt'),
    accepted_translations: formData.get('accepted_translations'),
    order_index: parseInt(formData.get('order_index') as string) || 0,
  })

  if (!validated.success) {
    return { error: validated.error.issues[0].message }
  }

  const parsedPrimary = splitPrimaryAndAcceptedTranslations(validated.data.pt)
  const primaryTranslation = parsedPrimary.primary || validated.data.pt.trim()
  const acceptedTranslations = mergeAcceptedTranslations(
    primaryTranslation,
    parsedPrimary.accepted,
    parseAcceptedTranslationsInput(validated.data.accepted_translations)
  )

  const { error } = await supabase.from('cards').insert({
    pack_id: validated.data.pack_id,
    english_phrase: validated.data.en,
    portuguese_translation: primaryTranslation,
    accepted_translations: acceptedTranslations,
  })

  if (error) return { error: error.message }

  revalidatePath('/admin/packs')
  return { success: true }
}

export async function deleteCard(id: string) {
  const { supabase } = await requireAdmin()

  const { error } = await supabase.from('cards').delete().eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/admin/packs')
  return { success: true }
}

type ScheduledReviewReleasePayload = {
  user_id: string
  pack_id: string
  card_id: string
  review_date: string
  next_review_date: string
  interval_days: number
  ease_factor: number
  repetitions: number
  quality: number
  total_reviews: number
}

export async function materializeScheduledReviewReleasesForUser(userId: string) {
  const supabase = await createClient()
  const now = new Date()
  const nowIso = now.toISOString()
  const todayKey = getAppDateString(now)

  const { data: schedules, error } = await supabase
    .from('assignments')
    .select('id,user_id,pack_id,status,game_mode')
    .eq('user_id', userId)
    .eq('game_mode', 'scheduled_review')

  if (error || !schedules) {
    if (error) console.error('Erro ao buscar agendamentos de revisão:', error.message)
    return
  }

  const dueSchedules = schedules.flatMap((schedule: { id: string; user_id: string; pack_id: string; status: string; game_mode: string }) => {
    const meta = parseScheduledReviewStatus(schedule.status)
    if (!meta || !isScheduledReviewDue(meta, now) || !schedule.user_id || !schedule.pack_id) {
      return []
    }

    return [{ schedule, meta }]
  })

  if (dueSchedules.length === 0) return

  type ParsedMeta = NonNullable<ReturnType<typeof parseScheduledReviewStatus>>
  const selectedCardIds = [
    ...new Set(
      dueSchedules.flatMap(({ meta }: { meta: ParsedMeta }) =>
        meta.cardIds.slice(0, Math.min(meta.cardsPerRelease, DEFAULT_REVIEW_SESSION_CARD_LIMIT))
      )
    ),
  ]

  if (selectedCardIds.length === 0) return

  const { data: existingReviews, error: reviewsError } = await supabase
    .from('card_reviews')
    .select('card_id,review_date,interval_days,ease_factor,repetitions,total_reviews')
    .eq('user_id', userId)
    .in('card_id', selectedCardIds)

  if (reviewsError) {
    console.error('Erro ao buscar reviews existentes:', reviewsError.message)
    return
  }

  type ExistingReviewRow = { card_id: string; review_date: string; interval_days: number; ease_factor: number; repetitions: number; total_reviews: number }
  const existingMap = new Map((existingReviews as ExistingReviewRow[] || []).map((row) => [row.card_id, row]))
  const payloadByCardId = new Map<string, ScheduledReviewReleasePayload>()

  for (const { schedule, meta } of dueSchedules) {
    const releaseCardIds = meta.cardIds.slice(0, Math.min(meta.cardsPerRelease, DEFAULT_REVIEW_SESSION_CARD_LIMIT))

    for (const cardId of releaseCardIds) {
      if (payloadByCardId.has(cardId)) continue

      const existing = existingMap.get(cardId)
      payloadByCardId.set(cardId, {
        user_id: schedule.user_id,
        pack_id: schedule.pack_id,
        card_id: cardId,
        review_date: existing?.review_date || nowIso,
        next_review_date: nowIso,
        interval_days: existing?.interval_days || 0,
        ease_factor: existing?.ease_factor || 2.5,
        repetitions: existing?.repetitions || 0,
        quality: 0,
        total_reviews: existing?.total_reviews || 0,
      })
    }
  }

  const payload = [...payloadByCardId.values()]
  if (payload.length === 0) return

  // Only move the due date when the version is unchanged; never replace a newer review.
  const { releaseScheduledCard } = await import('@/features/review/lib/releaseScheduledCard')
  try {
    for (let offset = 0; offset < payload.length; offset += 10) {
      await Promise.all(payload.slice(offset, offset + 10).map((record) => {
        const existing = existingMap.get(record.card_id)
        return releaseScheduledCard(supabase, record, existing ? existing.total_reviews : null)
      }))
    }
  } catch (error) {
    console.error('Erro ao materializar revisão agendada:', error)
    return
  }

  await Promise.all(
    dueSchedules.map(async ({ schedule, meta }: { schedule: { id: string; user_id: string; pack_id: string }; meta: ParsedMeta }) => {
      const { error: updateError } = await supabase
        .from('assignments')
        .update({
          status: buildScheduledReviewStatus({
            ...meta,
            lastReleaseKey: `${todayKey}@${meta.time}`,
          }),
        })
        .eq('id', schedule.id)

      if (updateError) {
        console.error('Erro ao atualizar agendamento materializado:', updateError.message)
      }
    })
  )
}

export async function startAssignmentTimer(assignmentId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Não autenticado')

  const { data: assignment, error } = await supabase
    .from('assignments')
    .select('id,user_id,status')
    .eq('id', assignmentId)
    .eq('user_id', user.id)
    .single()

  if (error || !assignment) {
    throw new Error(error?.message || 'Tarefa não encontrada')
  }

  const meta = parseAssignmentStatus(assignment.status)
  if (!meta.timeLimitMinutes) {
    return { startedAt: null, deadlineAt: null, timeLimitMinutes: null }
  }

  const startedAt = meta.timerStartedAt || new Date().toISOString()

  if (!meta.timerStartedAt) {
    let { error: updateError } = await supabase
      .from('assignments')
      .update({
        status: buildAssignmentStatus({
          ...meta,
          timerStartedAt: startedAt,
        }),
      })
      .eq('id', assignmentId)

    if (updateError && isAssignmentsStatusCheckError(updateError)) {
      ; ({ error: updateError } = await supabase
        .from('assignments')
        .update({ status: meta.baseStatus })
        .eq('id', assignmentId))
    }

    if (updateError) throw new Error(updateError.message)
  }

  revalidatePath('/home')
  revalidatePath(`/play/${assignmentId}`)

  return {
    startedAt,
    deadlineAt: getAssignmentDeadline({
      timeLimitMinutes: meta.timeLimitMinutes,
      timerStartedAt: startedAt,
    }),
    timeLimitMinutes: meta.timeLimitMinutes,
  }
}

export async function createMember(formData: FormData): Promise<ActionResult> {
  await requireAdmin()

  const username = (formData.get('username') as string || '').trim().toLowerCase()
  const password = (formData.get('password') as string || '').trim()

  if (!username || username.length < 3) return { success: false, error: 'Username deve ter pelo menos 3 caracteres' }
  if (!password || password.length < SIGNUP_MIN_PASSWORD_LENGTH) return { success: false, error: `Senha deve ter pelo menos ${SIGNUP_MIN_PASSWORD_LENGTH} caracteres` }
  if (Buffer.byteLength(password) > 72) return { success: false, error: 'A senha ultrapassa o tamanho máximo permitido.' }
  if (!/^[a-z0-9_]+$/.test(username)) return { success: false, error: 'Username só pode conter letras, números e _' }
  if (await isPasswordPwned(password)) return { success: false, error: PWNED_PASSWORD_MESSAGE }

  const result = await callAdminManageUser({ action: 'create', username, password })
  if (result.error) return result

  revalidatePath('/admin/dashboard')
  revalidatePath('/admin/members')
  revalidatePath('/admin/reports')
  return { success: true }
}

export async function deleteMember(userId: string): Promise<ActionResult> {
  const { supabase, user } = await requireAdmin()
  if (!z.string().uuid().safeParse(userId).success) return { success: false, error: 'Membro inválido.' }
  if (userId === user.id) return { success: false, error: 'Não é possível remover sua própria conta por este painel.' }
  const { data: target, error: targetError } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle()
  if (targetError || !target) return { success: false, error: 'Não foi possível confirmar o membro.' }
  if (target.role === 'admin') return { success: false, error: 'Contas administrativas não podem ser removidas por este painel.' }

  const result = await callAdminManageUser({ action: 'delete', userId })
  if (result.error) return result

  revalidatePath('/admin/dashboard')
  revalidatePath('/admin/members')
  revalidatePath('/admin/reports')
  return { success: true }
}

export async function updateMemberLevel(userId: string, levelCode: string, levelName: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin()

  if (!isLearnerCefrLevel(levelCode)) {
    return { success: false, error: 'Nível CEFR inválido (A1–C2).' }
  }

  const { createAdminClient } = await import('@/lib/supabase/server')
  const adminSupabase = createAdminClient()
  if (!adminSupabase) return { success: false, error: 'Admin client indisponível' }
  await setManualCefrLevel(supabase, userId, levelCode)

  const { error } = await adminSupabase.auth.admin.updateUserById(userId, {
    user_metadata: {
      english_level: levelCode,
      english_level_name: levelName,
      english_level_source: 'manual',
    },
  })

  if (error) return { success: false, error: error.message }

  revalidatePath(`/admin/members/${userId}`)
  revalidatePath('/home')
  return { success: true }
}

// ===== BULK IMPORT ACTIONS =====

export async function importPackWithCards(data: {
  name: string
  description?: string
  level?: z.infer<typeof CefrPackLevelSchema>
  visibility?: 'private' | 'public'
  cards: { en: string; pt: string }[]
}) {
  const { supabase, user } = await requireAdmin()

  // Validate data
  if (!data.name || data.name.length < 3) {
    return { error: 'Nome do pack deve ter pelo menos 3 caracteres' }
  }

  if (!data.cards || data.cards.length === 0) {
    return { error: 'Adicione pelo menos um card' }
  }

  const importAnalysis = analyzeImportCards(data.cards)

  if (importAnalysis.validCards.length === 0) {
    return { error: 'Nenhum card válido restou após remover vazios e duplicados.' }
  }

  // Create pack
  const payload = {
    name: data.name,
    description: data.description || null,
    level: data.level || 'B1',
    is_public: (data.visibility || 'public') === 'public',
    owner_id: data.visibility === 'private' ? user.id : null,
  }
  const { data: pack, error: packError } = await supabase
    .from('packs')
    .insert(payload)
    .select('id')
    .single()

  if (packError || !pack) {
    return { error: packError?.message || 'Erro ao criar pack' }
  }

  // Create card objects
  const cardsToInsert = importAnalysis.validCards.map((card) => {
    const parsedPrimary = splitPrimaryAndAcceptedTranslations(card.pt)
    const primaryTranslation = parsedPrimary.primary || card.pt.trim()

    return {
      pack_id: pack.id,
      english_phrase: card.en,
      portuguese_translation: primaryTranslation,
      accepted_translations: mergeAcceptedTranslations(primaryTranslation, parsedPrimary.accepted),
    }
  })

  // Create cards in chunks to avoid timeouts/limits
  const chunkSize = 50
  let insertedCount = 0

  for (let i = 0; i < cardsToInsert.length; i += chunkSize) {
    const chunk = cardsToInsert.slice(i, i + chunkSize)
    const { error: chunkError } = await supabase
      .from('cards')
      .insert(chunk)

    if (chunkError) {
      console.error(`Error inserting chunk starting at ${i}:`, chunkError.message)
      await supabase.from('packs').delete().eq('id', pack.id)
      return {
        error: `Erro ao importar alguns cards: ${chunkError.message}. ${insertedCount} cards foram importados.`,
        success: insertedCount > 0,
        packId: pack.id,
        cardCount: insertedCount
      }
    }
    insertedCount += chunk.length
  }

  revalidatePath('/admin/packs')
  revalidatePath('/blitz')
  return {
    success: true,
    packId: pack.id,
    cardCount: insertedCount,
    skippedDuplicates: importAnalysis.duplicateWithinImportCount,
    skippedEmpty: importAnalysis.emptyCount,
  }
}

export async function updateCard(
  id: string,
  data: { en?: string; pt?: string; acceptedTranslations?: string }
) {
  const { supabase } = await requireAdmin()

  const updateData: Record<string, string | string[]> = {}
  if (data.en) updateData.english_phrase = data.en
  if (data.pt !== undefined || data.acceptedTranslations !== undefined) {
    const { data: existingCard, error: existingCardError } = await supabase
      .from('cards')
      .select('portuguese_translation,accepted_translations')
      .eq('id', id)
      .single()

    if (existingCardError || !existingCard) {
      return { error: existingCardError?.message || 'Card não encontrado' }
    }

    const parsedPrimary = splitPrimaryAndAcceptedTranslations(
      data.pt ?? existingCard.portuguese_translation
    )
    const primaryTranslation =
      parsedPrimary.primary ||
      splitPrimaryAndAcceptedTranslations(existingCard.portuguese_translation).primary ||
      existingCard.portuguese_translation

    updateData.portuguese_translation = primaryTranslation
    updateData.accepted_translations = mergeAcceptedTranslations(
      primaryTranslation,
      parsedPrimary.accepted,
      parseAcceptedTranslationsInput(
        data.acceptedTranslations ?? (existingCard.accepted_translations || []).join('; ')
      )
    )
  }

  const { error } = await supabase
    .from('cards')
    .update(updateData)
    .eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/admin/packs')
  return { success: true }
}

export async function reorderCards(packId: string, cardIds: string[]) {
  const { supabase } = await requireAdmin()

  // Update order_index for each card
  const updates = cardIds.map((id, index) =>
    supabase
      .from('cards')
      .update({ order_index: index })
      .eq('id', id)
  )

  await Promise.all(updates)

  revalidatePath('/admin/packs')
  return { success: true }
}

// ===== SPACED REPETITION ACTIONS =====

export async function submitCardReview(data: {
  expectedTotalReviews?: number
  cardId: string
  packId: string
  quality: number
  previousInterval?: number
  previousEaseFactor?: number
  previousRepetitions?: number
  previousTotalReviews?: number
  previousLearningStep?: number | null
  previousLapses?: number
  latencyMs?: number
  streak?: number
  /**
   * A prática objetiva que precedeu a nota (escuta, digitação, fala…) e o que ela disse. É isso
   * que vira evidência de HABILIDADE no nível — a nota autoavaliada continua entrando como 'srs',
   * que não conta habilidade nenhuma, porque revelar o gabarito e se dar "Bom" não mede nada.
   */
  practiceMode?: string
  practiceOutcome?: 'correct' | 'partial' | 'wrong'
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Não autenticado')

  if (!Number.isInteger(data.quality) || data.quality < 0 || data.quality > 5) throw new Error('Avaliação inválida.')
  const practiceMode =
    data.practiceMode && isPlayableAssignmentGameMode(data.practiceMode) && data.practiceMode !== 'flashcard'
      ? data.practiceMode
      : null
  const practiceOutcome = ['correct', 'partial', 'wrong'].includes(data.practiceOutcome ?? '') ? data.practiceOutcome : null
  const [cardResult, previousResult] = await Promise.all([
    supabase.from('cards').select('id').eq('id', data.cardId).eq('pack_id', data.packId).maybeSingle(),
    supabase.from('card_reviews').select('interval_days,ease_factor,repetitions,total_reviews,learning_step,lapses')
      .eq('user_id', user.id).eq('card_id', data.cardId).maybeSingle(),
  ])
  if (cardResult.error || !cardResult.data) throw new Error('Card não disponível para revisão.')
  if (previousResult.error) throw new Error('Não foi possível carregar seu histórico de revisão.')
  const previousReview = previousResult.data
  if (data.expectedTotalReviews !== undefined && data.expectedTotalReviews !== (previousReview?.total_reviews || 0)) {
    throw new Error('Esta revisão já mudou. Recarregue a fila antes de continuar.')
  }

  // Learning ladder first, SM-2 day intervals only after the card graduates. This is what lets a
  // missed card come back inside the same session instead of a full day later — and what makes
  // the four rating grades resolve to different answers on a fresh card.
  const { scheduleReview, toSchedulingState } = await import('@/features/review/lib/learningSteps')

  const scheduled = scheduleReview(
    data.quality,
    toSchedulingState({
      interval_days: previousReview?.interval_days ?? 0,
      ease_factor: previousReview?.ease_factor ?? 2.5,
      repetitions: previousReview?.repetitions ?? 0,
      learning_step: previousReview?.learning_step ?? null,
      isNew: !previousReview,
    }),
  )

  // Conta o lapso ANTES de gravar. Só conta se o card já tinha graduado: errar enquanto se
  // aprende é o esperado, e é para isso que existe a escada.
  const { nextLapseCount } = await import('@/features/review/lib/leech')
  const jaTinhaGraduado = (previousReview?.repetitions ?? 0) > 0
  const lapses = nextLapseCount(data.quality, previousReview?.lapses ?? 0, jaTinhaGraduado)

  const nextReviewDate = new Date(Date.now() + scheduled.intervalMinutes * 60 * 1000)
  const reviewResult = {
    intervalDays: scheduled.intervalDays,
    easeFactor: scheduled.easeFactor,
    repetitions: scheduled.repetitions,
    nextReviewDate,
  }

  const { saveReviewRecord } = await import('@/features/review/lib/saveReviewRecord')
  await saveReviewRecord(supabase, {
      user_id: user.id,
      card_id: data.cardId,
      pack_id: data.packId,
      review_date: new Date().toISOString(),
      next_review_date: reviewResult.nextReviewDate.toISOString(),
      interval_days: reviewResult.intervalDays,
      ease_factor: reviewResult.easeFactor,
      repetitions: reviewResult.repetitions,
      learning_step: scheduled.learningStep,
      lapses,
      quality: data.quality,
      study_evidence: { kind: 'review', mode: practiceMode && practiceOutcome ? practiceMode : null, outcome: practiceMode && practiceOutcome ? practiceOutcome : null },
      total_reviews: (previousReview?.total_reviews || 0) + 1,
  }, data.expectedTotalReviews, Boolean(previousReview))

  await updateStreak(user.id).catch(error => console.error('Erro ao atualizar sequência da revisão:', error))

  // Evaluate Gamification
  evaluateGamification(user.id, {
    type: 'review',
    accuracy: data.quality >= 3 ? 100 : 0,
    correct: data.quality >= 3 ? 1 : 0,
    wrong: data.quality < 3 ? 1 : 0,
    streak: data.streak
  }).catch(err => console.error('Erro na gamificação (review):', err))

  // "Quase" (palavras certas com erro de digitação) conta como acerto de habilidade: a frase
  // estava lá. A restrição de nota já cobrou o deslize no agendamento.
  await recordCefrInteraction(supabase, user.id, data.packId, practiceMode && practiceOutcome
    ? { correct: practiceOutcome === 'wrong' ? 0 : 1, total: 1, cardId: data.cardId, gameMode: practiceMode, evidenceId: `review:${data.cardId}:${(previousReview?.total_reviews ?? 0) + 1}` }
    : { correct: data.quality >= 3 ? 1 : 0, total: 1, cardId: data.cardId, gameMode: 'srs' }
  ).catch((err) => console.error('Erro ao atualizar nível CEFR (review):', err))

  revalidatePath('/home')
  revalidatePath('/continuar')
  revalidatePath('/history')
  return { success: true, reviewResult }
}

export async function refreshReviewQueue() {
  revalidatePath('/review')
  revalidatePath('/home')
  revalidatePath('/continuar')
  revalidatePath('/history')
}

export async function getDueCards() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return {
      dueCards: [],
      totalDue: 0,
      totalBacklogDue: 0,
      deferredDue: 0,
      newCardsLimit: 0,
      sessionLimit: 0,
      packCardsByPackId: {},
    }
  }

  try {
    await materializeScheduledReviewReleasesForUser(user.id)
    const { buildReviewSessionPayload } = await import('@/features/review/lib/reviewSession')
    const cefrProfile = await getLearnerCefrProfile(supabase, user.id, user.user_metadata)
    const queue = await buildReviewSessionPayload(
      supabase as unknown as Parameters<typeof buildReviewSessionPayload>[0],
      user.id,
      cefrProfile.level
    )
    return {
      dueCards: queue.dueCards,
      totalDue: queue.totalDue,
      totalBacklogDue: queue.totalBacklogDue,
      deferredDue: queue.deferredDue,
      newCardsLimit: queue.newCardsLimit,
      sessionLimit: queue.sessionLimit,
      packCardsByPackId: queue.packCardsByPackId,
    }
  } catch (error) {
    console.error('Error fetching due cards:', error)
    return {
      dueCards: [],
      totalDue: 0,
      totalBacklogDue: 0,
      deferredDue: 0,
      newCardsLimit: 0,
      sessionLimit: 0,
      packCardsByPackId: {},
    }
  }
}

export async function getReviewStats() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  await materializeScheduledReviewReleasesForUser(user.id)
  const cefrProfile = await getLearnerCefrProfile(supabase, user.id, user.user_metadata)
  return getReviewQueueForUser(
    supabase as unknown as Parameters<typeof getReviewQueueForUser>[0],
    user.id,
    { userLevel: cefrProfile.level }
  )
}

export async function addCardsToExistingPack(data: {
  packId: string
  cards: { en: string; pt: string }[]
}) {
  const { supabase } = await requireAdmin()

  // Validate data
  if (!data.packId) {
    return { error: 'Pack ID é obrigatório' }
  }

  if (!data.cards || data.cards.length === 0) {
    return { error: 'Adicione pelo menos um card' }
  }

  // Check if pack exists
  const { data: pack, error: packError } = await supabase
    .from('packs')
    .select('id, name')
    .eq('id', data.packId)
    .single()

  if (packError || !pack) {
    return { error: packError?.message || 'Pack não encontrado' }
  }

  const { data: existingCards, error: existingCardsError } = await supabase
    .from('cards')
    .select('english_phrase,portuguese_translation')
    .eq('pack_id', data.packId)

  if (existingCardsError) {
    return { error: existingCardsError.message }
  }

  const importAnalysis = analyzeImportCards(
    data.cards,
    (existingCards as { english_phrase: string; portuguese_translation: string }[] || []).map((card) => ({
      en: card.english_phrase,
      pt: card.portuguese_translation,
    }))
  )

  if (importAnalysis.validCards.length === 0) {
    return { error: 'Nenhum card novo restou após remover vazios e duplicados.' }
  }

  // Create card objects
  const cardsToInsert = importAnalysis.validCards.map((card) => {
    const parsedPrimary = splitPrimaryAndAcceptedTranslations(card.pt)
    const primaryTranslation = parsedPrimary.primary || card.pt.trim()

    return {
      pack_id: data.packId,
      english_phrase: card.en,
      portuguese_translation: primaryTranslation,
      accepted_translations: mergeAcceptedTranslations(primaryTranslation, parsedPrimary.accepted),
    }
  })

  // Create cards in chunks to avoid timeouts/limits
  const chunkSize = 50
  let insertedCount = 0

  for (let i = 0; i < cardsToInsert.length; i += chunkSize) {
    const chunk = cardsToInsert.slice(i, i + chunkSize)
    const { error: chunkError } = await supabase
      .from('cards')
      .insert(chunk)

    if (chunkError) {
      console.error(`Error inserting chunk starting at ${i}:`, chunkError.message)
      return {
        error: `Erro ao importar alguns cards: ${chunkError.message}. ${insertedCount} cards foram importados.`,
        success: insertedCount > 0,
        packId: data.packId,
        cardCount: insertedCount
      }
    }
    insertedCount += chunk.length
  }

  revalidatePath('/admin/packs')
  revalidatePath('/blitz')
  return {
    success: true,
    packId: data.packId,
    cardCount: insertedCount,
    skippedDuplicates:
      importAnalysis.duplicateWithinImportCount + importAnalysis.duplicateAgainstExistingCount,
    skippedEmpty: importAnalysis.emptyCount,
  }
}

// ===== GAMIFICATION ACTIONS =====

export async function evaluateGamification(
  userId: string,
  stats: GamificationStats
): Promise<GamificationResult> {
  const supabase = await createClient()
  const unlockedBadgeResults: GamificationResult['unlockedBadges'] = []
  const questsCompleted: string[] = []

  // 1. Update Quests
  const { data: quests } = await supabase
    .from('user_quests')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'active')

  if (quests && quests.length > 0) {
    for (const quest of quests) {
      if (quest.expires_at && new Date(quest.expires_at).getTime() <= Date.now()) continue
      let progressIncrement = 0
      if (quest.quest_type === 'any_session') progressIncrement = 1
      if (quest.quest_type === 'listening_game' && stats.gameMode === 'listening') progressIncrement = 1
      if (quest.quest_type === 'speaking_game' && stats.gameMode === 'speaking') progressIncrement = 1
      if (quest.quest_type === 'perfect_accuracy' && stats.accuracy === 100) progressIncrement = 1
      if (quest.quest_type === 'blitz_session' && stats.type === 'blitz') progressIncrement = 1
      if (
        quest.quest_type === 'blitz_combo' &&
        stats.type === 'blitz' &&
        (stats.maxCombo || 0) >= quest.target
      ) {
        progressIncrement = quest.target - quest.progress
      }

      if (progressIncrement > 0) {
        const newProgress = Math.min(quest.target, quest.progress + progressIncrement)
        const newStatus = newProgress >= quest.target ? 'completed' : 'active'

        const { data: savedQuest, error: saveError } = await supabase
          .from('user_quests')
          .update({ progress: newProgress, status: newStatus })
          .eq('id', quest.id).eq('progress', quest.progress).eq('status', 'active').select('id').maybeSingle()

        if (!saveError && savedQuest && newStatus === 'completed') {
          questsCompleted.push(quest.quest_type)
        }
      }
    }
  }

  // 2. Evaluate Badges
  const { data: allBadges } = await supabase.from('badges').select('*')
  const { data: unlockedBadges } = await supabase
    .from('user_badges')
    .select('badge_id')
    .eq('user_id', userId)

  const unlockedIds = new Set((unlockedBadges as { badge_id: string }[])?.map((ub) => ub.badge_id) || [])

  if (allBadges) {
    for (const badge of allBadges) {
      if (unlockedIds.has(badge.id)) continue

      let shouldUnlock = false

      if (badge.condition_type === 'total_sessions') {
        const { count } = await supabase
          .from('game_sessions')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', userId)
        if (count && count >= badge.target_value) shouldUnlock = true
      }

      if (badge.condition_type === 'perfect_games' && stats.wrong === 0 && (stats.correct || 0) >= 10) {
        shouldUnlock = true
      }

      if (badge.condition_type === 'streak_days' && (stats.streak || 0) >= badge.target_value) {
        shouldUnlock = true
      }

      if (
        badge.condition_type === 'blitz_score' &&
        stats.type === 'blitz' &&
        (stats.blitzScore || 0) >= badge.target_value
      ) {
        shouldUnlock = true
      }

      if (shouldUnlock) {
        const { error: badgeError } = await supabase
          .from('user_badges')
          .insert({ user_id: userId, badge_id: badge.id })
        if (badgeError) continue

        unlockedBadgeResults.push({
          name: badge.name,
          icon_name: badge.icon_name,
        })
      }
    }
  }

  return { unlockedBadges: unlockedBadgeResults, questsCompleted }
}

/**
 * Lista TODAS as missões, para o painel administrativo.
 *
 * A página lia `user_quests` direto do navegador, sujeita à RLS, cuja política de SELECT é
 * `auth.uid() = user_id`. O resultado: o admin criava missão para três alunos e via uma — a
 * dele. Listar é uma operação sobre linhas de outras pessoas, então precisa do cliente
 * administrativo, atrás da mesma checagem de papel das outras ações de missão.
 */

export async function updateWeeklyReportPreferenceAction(enabled: boolean) {
  if (typeof enabled !== 'boolean') return { success: false, error: 'Preferência inválida.' }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Não autenticado' }
  const adminSupabase = createAdminClient()
  if (!adminSupabase) return { success: false, error: 'Admin client indisponível' }

  const { error } = await adminSupabase
    .from('profiles')
    .update({
      weekly_report_enabled: enabled,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id)

  if (error) {
    console.error('Weekly report preference update failed', { userId: user.id, error })
    return { success: false, error: 'Não foi possível atualizar a preferência.' }
  }

  revalidatePath('/settings')
  return { success: true }
}

const TutorHistorySchema = z.array(z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(2_000),
})).min(1).max(24)

export async function generateTutorResponse(
  history: { role: 'user' | 'assistant'; content: string }[],
  scenarioId: string
) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return { error: 'Não autenticado' }
    }
    // Tutor de IA é Pro. Checado aqui, no servidor, a cada mensagem.
    if (!(await getProAccess(user.id)).pro) {
      return { error: PRO_REQUIRED_ERROR, proRequired: true as const }
    }

    const transcript = TutorHistorySchema.safeParse(history)
    const scenario = getTutorScenario(scenarioId)
    if (!transcript.success || !scenario || transcript.data.at(-1)?.role !== 'user') {
      return { error: 'A conversa é inválida ou longa demais.' }
    }

    if ((await getSecurityBlock('user', user.id)).blocked) {
      return { error: 'Acesso temporariamente bloqueado por segurança.' }
    }

    const cefrProfile = await getLearnerCefrProfile(supabase, user.id, user.user_metadata)
    const studentLevel = cefrProfile.level || scenario.level
    const rateLimitKey = `ai_tutor:${user.id}`
    const limited = await isRateLimited('ai_tutor', rateLimitKey, 40, 3600)
    if (limited) {
      return { error: 'Muitas mensagens para o tutor. Tente novamente mais tarde.' }
    }

    const systemPrompt = `You are a helpful English tutor for Brazilian students. You are participating in a roleplay scenario.
  Scenario: ${scenario.name}.
  Context: ${scenario.context}.
  Your Role: ${scenario.assistantRole}.
  Student CEFR level: ${studentLevel}. Adjust vocabulary and sentence complexity to this level.
  
  Instructions:
  1. Keep your responses short and conversational (max 2-3 sentences).
  2. Speak naturally like a native speaker.
  3. Stay in character for the scenario.
  4. After your response, if the student made a significant grammar, vocabulary, or pragmatics mistake in their previous message, add a short correction tip in Brazilian Portuguese, wrapped in [TIP] tags.
  Example: "Great choice! I will bring your latte in a minute. [TIP] Em contextos formais, prefira 'I would like' em vez de 'I want'."`

    const content = await createGroqChatCompletion({
      model: AI_MODELS.tutor,
      messages: [{ role: 'system', content: systemPrompt }, ...transcript.data],
      temperature: 0.7,
      maxTokens: 300,
    })

    const reply=parseTutorReply(content)
    if (!reply.content) return reply
    return {...reply,audioPermit:issueTutorAudioPermit(user.id,scenario.id,reply.content)}
  } catch (error) {
    console.error('Error in generateTutorResponse:', error)
    return { error: 'Erro ao processar resposta do tutor.' }
  }
}

// ===== BLITZ ACTIONS =====

/**
 * Item da fila de revisão, do jeito que o Blitz precisa dele: o card em si e o pack de onde veio
 * (`packs(*)` já vem no select da fila), que é quem carrega o nível.
 */
type BlitzQueueItem = {
  id?: string
  cards?: Card
  packs?: { level?: string | null } | null
}

export async function getBlitzCards(limit = 40): Promise<{ cards: Card[]; newCardIds: string[]; userId?: string; error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { cards: [], newCardIds: [], error: 'Não autenticado' }

  const cefrProfile = await getLearnerCefrProfile(supabase, user.id, user.user_metadata)
  const targetLevel = cefrProfile.level

  // Junta bem mais candidatos do que a partida usa: ranquear 40 para escolher 40 é só reordenar.
  // Com três vezes o tamanho da partida, a escolha passa a ser de verdade — sobra o que descartar.
  const candidateTarget = limit * 3

  /**
   * Teto da contribuição da fila de revisão.
   *
   * A revisão entra porque um card prestes a ser perdido merece aparecer no Blitz — mas ela não
   * pode ser a partida inteira. Antes ela podia encher sozinha os 120 candidatos e empurrar o
   * catálogo para fora da partida. Um terço mantém o sinal do que está escapando e devolve a
   * maioria das vagas ao material do projeto.
   */
  const reviewCap = Math.ceil(candidateTarget / 3)

  const collected: Card[] = []
  const seenIds = new Set<string>()

  const pushCards = (rows: Card[] | null | undefined) => {
    for (const row of rows || []) {
      if (!row.id || seenIds.has(row.id)) continue
      seenIds.add(row.id)
      collected.push(row)
    }
  }

  try {
    await materializeScheduledReviewReleasesForUser(user.id)
    const queue = await getReviewQueueForUser(
      supabase as unknown as Parameters<typeof getReviewQueueForUser>[0],
      user.id,
      { userLevel: targetLevel }
    )

    // O item da fila traz o pack junto (`packs(*)`), então o nível sai daqui sem consulta extra.
    const dueInScope = filterToLevelScope(
      queue.dueCards as unknown as BlitzQueueItem[],
      (item) => item.packs?.level,
      targetLevel
    )

    for (const item of dueInScope) {
      if (item.cards?.id) {
        pushCards([item.cards])
      } else if (item.id) {
        pushCards([item as unknown as Card])
      }
      if (collected.length >= reviewCap) break
    }
  } catch (error) {
    console.error('Error loading review cards for Blitz:', error)
  }

  /**
   * O catálogo do projeto, sempre — não como último recurso.
   *
   * Este bloco vivia atrás de `if (collected.length < candidateTarget)`, depois de a revisão e dos
   * packs atribuídos. Dois defeitos saíam daí:
   *
   * 1. Com a fila de revisão grande o bastante para encher os candidatos, ele simplesmente não
   *    executava — a partida virava releitura da rotina.
   * 2. Mesmo quando executava, olhava só `.order('created_at' desc).limit(20)` e ficava com 8
   *    packs. Num catálogo de ~105 coleções, a grande maioria era inalcançável pelo Blitz,
   *    independente do nível do aluno. Este era o caso comum, não o raro.
   *
   * Agora a consulta não tem limite e o pool é sorteado sobre o catálogo inteiro dentro do teto de
   * nível. Quem protege o aluno é o teto, não a escassez de material.
   *
   * O tier de "packs das atribuições" que existia aqui saiu: aqueles packs são packs do catálogo,
   * então já entram por este caminho. Mantê-lo só daria a eles duas chances de serem sorteados —
   * reintroduzindo pela porta dos fundos o viés que esta mudança remove.
   */
  const { data: packs } = await supabase
    .from('packs')
    .select('id, name, level')
    .or(`is_public.eq.true,is_public.is.null,owner_id.eq.${user.id}`)

  const readLevel = (pack: { level: string | null }) => pack.level
  const inScope = filterToLevelScope(packs ?? [], readLevel, targetLevel)
  const pool = selectBlitzPackPool(inScope, { readLevel, userLevel: targetLevel })
  const introductory = ['A1', 'A2', 'B1'].includes(blitzLevelCeiling(targetLevel))
  const core = introductory ? inScope.filter(pack => blitzVerbPackPriority(pack.name) > 0) : []
  const catalogIds = [...new Set([...core, ...pool].map(pack => pack.id))]
  const [catalog, dialogue, history] = await Promise.all([
    catalogIds.length ? supabase.from('cards').select('*').in('pack_id', catalogIds).limit(candidateTarget * 3) : null,
    introductory ? supabase.from('cards').select('*').in('english_phrase', [...BLITZ_DIALOGUE_PHRASES]) : null,
    supabase.from('card_reviews').select('cards(*,packs(level))')
      .eq('user_id', user.id).gt('total_reviews', 0).order('review_date', { ascending: false })
      .limit(candidateTarget),
  ])
  const scopedPackIds = new Set(inScope.map(pack => pack.id))
  pushCards((dialogue?.data ?? []).filter(card => scopedPackIds.has(card.pack_id)) as Card[])
  pushCards(catalog?.data as Card[] | null | undefined)
  const studiedRows = (history.data ?? []) as unknown as Array<{ cards: (Card & { packs: { level: string | null } | null }) | null }>
  const studiedCards = studiedRows.flatMap(row => row.cards ? [row.cards] : [])
  pushCards(filterToLevelScope(studiedCards, card => card.packs?.level, targetLevel))

  // Rank for relevance before giving the deck a warm-up and spacing new material.
  const signals = await collectCardSignals(
    supabase as unknown as Parameters<typeof collectCardSignals>[0],
    user.id,
    collected.map((card) => ({ id: card.id, pack_id: card.pack_id }))
  )

  const ranked = rankCards([...signals.values()], { userLevel: targetLevel, mode: 'blitz' })
  const byId = new Map(collected.map((card) => [card.id, card]))
  const rankedCards = ranked
    .map(item => byId.get(item.signal.cardId))
    .filter((card): card is Card => Boolean(card))
  return { ...buildBalancedBlitzDeck(rankedCards, signals, targetLevel, limit), userId: user.id, error: null }
}

function toBlitzTempCards(cards: Array<{ en: string; pt: string }>): Card[] {
  const now = new Date().toISOString()
  const packId = `blitz-ai-${randomUUID()}`

  return cards.map((card) => ({
    id: randomUUID(),
    pack_id: packId,
    english_phrase: card.en,
    portuguese_translation: card.pt,
    accepted_translations: [],
    audio_url: null,
    created_at: now,
    en: card.en,
    pt: card.pt,
  }))
}

function deduplicateBlitzCards(cards: Array<{ en: string; pt: string }>): Array<{ en: string; pt: string }> {
  const seen = new Set<string>()
  const result: Array<{ en: string; pt: string }> = []

  for (const card of cards) {
    const normalized = card.en.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim()

    // Skip exact or near-duplicates
    let isDuplicate = seen.has(normalized)

    if (!isDuplicate) {
      // Check high word overlap with existing
      for (const existing of seen) {
        const wordsA = new Set(normalized.split(' ').filter(Boolean))
        const wordsB = new Set(existing.split(' ').filter(Boolean))
        if (wordsA.size < 3 || wordsB.size < 3) continue
        const overlap = [...wordsA].filter(w => wordsB.has(w)).length
        const ratio = overlap / Math.min(wordsA.size, wordsB.size)
        if (ratio > 0.75) {
          isDuplicate = true
          break
        }
      }
    }

    if (!isDuplicate) {
      seen.add(normalized)
      result.push(card)
    }
  }

  return result
}

export async function getBlitzAiRateStatus(): Promise<{
  limited: boolean
  retryAfterSeconds: number
}> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !(await getProAccess(user.id)).pro) return { limited: false, retryAfterSeconds: 0 }

  return peekRateLimit('blitz_ai_generation', user.id, 10)
}

export async function generateBlitzAiPack(limit = 32): Promise<{
  cards: Card[]
  userId?: string
  pack: BlitzAiPackDraft | null
  error: string | null
}> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { cards: [], pack: null, error: 'Não autenticado' }
  // Blitz com IA é Pro. Checado aqui, no servidor, antes de gastar qualquer chamada de IA.
  if (!(await getProAccess(user.id)).pro) return { cards: [], pack: null, error: PRO_REQUIRED_ERROR }
  if ((await getSecurityBlock('user', user.id)).blocked) {
    return { cards: [], pack: null, error: 'Acesso temporariamente bloqueado por segurança.' }
  }

  // O nível vem do perfil, não da URL. Antes a dificuldade chegava como parâmetro e nada a
  // comparava com o nível real: dava para pedir conteúdo muito acima do próprio inglês.
  const cefrProfile = await getLearnerCefrProfile(supabase, user.id, user.user_metadata)
  const userLevel = cefrProfile.level
  const teto = blitzLevelCeiling(userLevel)

  const safeLimit = Math.min(Math.max(Math.trunc(limit) || 32, 8), 40)
  const limited = await isRateLimited('blitz_ai_generation', user.id, 10, 24 * 60 * 60)
  if (limited) {
    return {
      cards: [],
      pack: null,
      error: 'Limite diário de gerações do Blitz IA atingido. Tente novamente amanhã.',
    }
  }

  try {
    const content = await createGroqChatCompletion({
      model: AI_MODELS.blitz,
      temperature: 0.75,
      jsonMode: true,
      maxTokens: 4096,
      messages: [
        {
          role: 'system',
          content: 'Você é um professor de inglês especialista em criar materiais de estudo para brasileiros. Sempre gere traduções 100% naturais em português brasileiro (pt-BR). IMPORTANTE: Cada geração para o mesmo nível deve ser completamente original, com máxima variedade estrutural e lexical. Nunca repita frases ou ideias de outras gerações. Retorne apenas JSON válido.',
        },
        { role: 'user', content: buildBlitzAiPrompt(safeLimit, userLevel) },
      ],
    })

    const generatedCards = parseGeneratedCards(content)
    const importAnalysis = analyzeImportCards(generatedCards)
    const validCards = deduplicateBlitzCards(importAnalysis.validCards)
      .filter(card => isSuitableNewBlitzPhrase(card.en, teto))
      .sort((a, b) => blitzPhraseWordCount(a.en) - blitzPhraseWordCount(b.en))
      .slice(0, safeLimit)

    if (validCards.length < 4) {
      return { cards: [], pack: null, error: 'A IA não gerou cards suficientes para o Blitz.' }
    }

    // O pack efêmero guarda o TETO da partida em `level`. Isso importa depois: se a pessoa salvar
    // o pack na biblioteca, é esse nível que decide se ele volta no Blitz padrão dela — e um pack
    // gerado no teto dela sempre volta.
    const faixa = blitzLevelsInScope(userLevel)
    const faixaLabel = faixa.length > 1 ? `${faixa[0]}–${teto}` : teto
    const pack: BlitzAiPackDraft = {
      name: `Blitz IA ${teto} - ${getAppDateString()}`,
      description: `Pack efêmero gerado por IA no seu nível (CEFR ${faixaLabel}) durante uma partida de Blitz.`,
      level: teto,
      cards: validCards,
    }

    return {
      cards: toBlitzTempCards(validCards),
      userId: user.id,
      pack,
      error: null,
    }
  } catch (error) {
    console.error('Erro ao gerar Blitz IA:', error)
    return { cards: [], pack: null, error: 'Não foi possível gerar o Blitz IA agora.' }
  }
}

export async function saveBlitzAiPack(input: BlitzAiPackDraft, voice?: string) {
  const parsed = SaveBlitzAiPackSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false as const, error: 'Pack gerado inválido.' }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false as const, error: 'Não autenticado' }
  if (!(await getProAccess(user.id)).pro) return { success: false as const, error: PRO_REQUIRED_ERROR }
  if ((await getSecurityBlock('user', user.id)).blocked) {
    return { success: false as const, error: 'Acesso temporariamente bloqueado por segurança.' }
  }

  const adminSupabase = createAdminClient()
  if (!adminSupabase) {
    return { success: false as const, error: 'Serviço temporariamente indisponível para salvar o pack.' }
  }

  const importAnalysis = analyzeImportCards(parsed.data.cards)
  if (importAnalysis.validCards.length < 2) {
    return { success: false as const, error: 'Não há cards suficientes para salvar.' }
  }

  if (await isRateLimited('blitz_ai_pack_save', user.id, 10, 24 * 60 * 60)) {
    return { success: false as const, error: 'Limite diário de coleções do Blitz atingido. Tente novamente amanhã.' }
  }

  const selectedVoice = parseTtsVoice(voice)

  const { data: pack, error: packError } = await adminSupabase
    .from('packs')
    .insert({
      name: parsed.data.name,
      description: parsed.data.description || null,
      level: parsed.data.level ?? null,
      owner_id: user.id,
      is_public: false,
      category: 'Blitz IA',
    })
    .select('id')
    .single()

  if (packError || !pack) {
    console.error('Erro ao salvar pack do Blitz IA:', packError)
    return { success: false as const, error: 'Não foi possível salvar o pack.' }
  }

  const cardsToInsert = importAnalysis.validCards.map((card) => {
    const parsedPrimary = splitPrimaryAndAcceptedTranslations(card.pt)
    const primaryTranslation = parsedPrimary.primary || card.pt.trim()

    const id=randomUUID()
    return {
      id, audio_url:privateCardAudioUrl(id,selectedVoice),
      pack_id: pack.id,
      english_phrase: card.en,
      portuguese_translation: primaryTranslation,
      accepted_translations: mergeAcceptedTranslations(primaryTranslation, parsedPrimary.accepted),
    }
  })

  const { data: insertedCards, error: cardsError } = await adminSupabase
    .from('cards')
    .insert(cardsToInsert)
    .select('id, english_phrase')

  if (cardsError || !insertedCards || insertedCards.length === 0) {
    console.error('Erro ao salvar cards do Blitz IA:', cardsError)
    await adminSupabase.from('packs').delete().eq('id', pack.id)
    return { success: false as const, error: 'Não foi possível salvar os cards do pack.' }
  }

  const { error: assignmentError } = await adminSupabase.from('assignments').insert({
    user_id: user.id,
    pack_id: pack.id,
    game_mode: 'flashcard',
    status: 'pending',
    assigned_date: getAppDateString(),
    assigned_by: 'self',
  })

  if (assignmentError) {
    console.error('Erro ao atribuir pack do Blitz IA:', assignmentError)
    await adminSupabase.from('packs').delete().eq('id', pack.id)
    return { success: false as const, error: 'O pack foi criado, mas não entrou na sua rotina.' }
  }

  revalidatePath('/library')
  revalidatePath('/home')
  revalidatePath('/study')
  revalidatePath('/review')
  revalidatePath('/blitz')

  return {
    success: true as const,
    packId: pack.id,
    cardCount: insertedCards.length,
  }
}

const BlitzMissReviewSchema = z.object({
  cardIds: z.array(z.string().uuid()).min(1).max(50),
})

export async function queueBlitzMissesForReview(cardIds: string[]) {
  const parsed = BlitzMissReviewSchema.safeParse({ cardIds })
  if (!parsed.success) {
    return { success: false as const, error: 'Nenhum card válido para revisar' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false as const, error: 'Não autenticado' }
  }

  const uniqueCardIds = [...new Set(parsed.data.cardIds)]

  const { data: sessionData, error: sessionError } = await supabase
    .from('game_sessions')
    .insert({
      user_id: user.id,
      assignment_id: null,
      correct_answers: 0,
      wrong_answers: uniqueCardIds.length,
      max_streak: 0,
    })
    .select('id')
    .single()

  if (sessionError || !sessionData?.id) {
    console.error('Erro ao criar sessão de revisão do Blitz:', sessionError)
    return { success: false as const, error: 'Não foi possível salvar os erros' }
  }

  const now = new Date().toISOString()
  const errorInserts = uniqueCardIds.map((cardId) => ({
    session_id: sessionData.id,
    user_id: user.id,
    card_id: cardId,
    created_at: now,
  }))

  const { error: logsError } = await supabase.from('session_errors').insert(errorInserts)
  if (logsError) {
    console.error('Erro ao salvar erros do Blitz:', logsError)
    return { success: false as const, error: 'Não foi possível registrar os erros' }
  }

  // Mesmo agendador da revisão: o erro no Blitz vira lapso pela escada, não um reset SM-2.
  const { syncGameAnswersToSrs } = await import('@/features/review/lib/gameSrsSync')
  await syncGameAnswersToSrs(supabase as unknown as Parameters<typeof syncGameAnswersToSrs>[0], {
    userId: user.id,
    missedCardIds: uniqueCardIds,
  })

  revalidatePath('/review')
  revalidatePath('/home')
  revalidatePath('/problem-words')

  return {
    success: true as const,
    queuedCount: uniqueCardIds.length,
    reviewPath: `/review?source=blitz&cards=${uniqueCardIds.join(',')}`,
  }
}

export async function getUserBlitzBestScore() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return 0

  const { data, error } = await supabase
    .from('blitz_runs')
    .select('score')
    .eq('user_id', user.id)
    .order('score', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error && !isBlitzTableMissingError(error)) {
    console.error('Erro ao buscar recorde de Blitz:', error.message)
  }

  return data?.score ?? 0
}

export async function saveBlitzRun(data: {
  score: number
  maxCombo: number
  cardsAnswered: number
  durationMs: number
  correctCardIds?: string[]
  reviewAttempts?: BlitzReviewAttempt[]
}) {
  const parsed = BlitzRunSchema.safeParse(data)
  if (!parsed.success) throw new Error('Partida inválida')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Não autenticado')

  const { error } = await supabase.from('blitz_runs').insert({
    user_id: user.id,
    score: parsed.data.score,
    max_combo: parsed.data.maxCombo,
    cards_answered: parsed.data.cardsAnswered,
    duration_ms: parsed.data.durationMs,
  })

  if (error) {
    if (isBlitzTableMissingError(error)) {
      console.warn('Tabela blitz_runs ausente. Aplique a migration do Supabase para salvar partidas.')
      return {
        success: false,
        bestScore: parsed.data.score,
        tableMissing: true as const,
      }
    }
    throw new Error(error.message)
  }

  // Compare the submitted text against the stored phrases, using the member's own access.
  const reviewAttempts = parsed.data.reviewAttempts ?? []
  const priorityReview = await (async () => {
    const ids = [...new Set(reviewAttempts.map(attempt => attempt.cardId))]
    if (!ids.length) return []
    const { data: cards, error } = await supabase.from('cards').select('id,english_phrase').in('id', ids)
    if (error) throw error
    const phrases = new Map(cards.map(card => [card.id, card.english_phrase]))
    return [...new Set(reviewAttempts.filter(attempt => {
      const phrase = phrases.get(attempt.cardId)
      return phrase && isBlitzPriorityMiss(phrase, attempt)
    }).map(attempt => attempt.cardId))]
  })().catch(error => {
    console.error('Erro ao classificar revisão prioritária do Blitz:', error)
    return []
  })

  let priorityReviewCardIds: string[] = []
  if (priorityReview.length || parsed.data.correctCardIds?.length) {
    const { syncGameAnswersToSrs } = await import('@/features/review/lib/gameSrsSync')
    const sync = syncGameAnswersToSrs(supabase as unknown as Parameters<typeof syncGameAnswersToSrs>[0], {
      userId: user.id,
      missedCardIds: priorityReview,
      correctCardIds: parsed.data.correctCardIds,
      reviewMissesNow: true,
    }).catch(error => {
      console.error('Erro ao sincronizar revisão após Blitz:', error)
      return { writtenCardIds: [] as string[] }
    })
    if (priorityReview.length) {
      const { writtenCardIds } = await sync
      priorityReviewCardIds = priorityReview.filter(id => writtenCardIds.includes(id))
      if (priorityReviewCardIds.length) revalidatePath('/review')
    }
  }

  const today = getAppDateString()
  const { data: streakBefore } = await supabase
    .from('user_streaks')
    .select('last_activity_date')
    .eq('user_id', user.id)
    .maybeSingle()

  const wasActiveToday = streakBefore?.last_activity_date === today
  let streakUpdated = false
  let gamification: GamificationResult = { unlockedBadges: [], questsCompleted: [] }

  try {
    await updateStreak(user.id)
    streakUpdated = !wasActiveToday
  } catch (streakError) {
    console.error('Erro ao atualizar streak após Blitz:', streakError)
  }

  try {
    gamification = await evaluateGamification(user.id, {
      type: 'blitz',
      blitzScore: parsed.data.score,
      maxCombo: parsed.data.maxCombo,
    })
  } catch (gamificationError) {
    console.error('Erro na gamificação do Blitz:', gamificationError)
  }

  const bestScore = await getUserBlitzBestScore()
  revalidatePath('/blitz')
  revalidatePath('/blitz/ranking')
  revalidatePath('/home')
  return {
    success: true,
    bestScore: Math.max(bestScore, parsed.data.score),
    streakUpdated,
    priorityReviewCardIds,
    unlockedBadges: gamification.unlockedBadges,
    questsCompleted: gamification.questsCompleted,
  }
}

/**
 * MFA (Multi-Factor Authentication) Actions
 */

export async function enrollMFA() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Não autenticado')

  const limited = await isRateLimited('mfa_enroll', user.id, 3, 60 * 60)
  if (limited) {
    await recordSecurityEvent({
      eventType: 'mfa_enroll_rate_limited',
      severity: 'medium',
      actorUserId: user.id,
    })
    throw new Error('Muitas tentativas de configurar 2FA. Aguarde e tente novamente.')
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    issuer: 'Kivora English',
    friendlyName: user.email
  })

  if (error) throw new Error(error.message)

  await recordSecurityEvent({
    eventType: 'mfa_enroll_started',
    severity: 'low',
    actorUserId: user.id,
  })

  return data
}

export async function verifyMFA(factorId: string, code: string) {
  const supabase = await createClient()
  const ip = await getClientIp()
  const factorHash = hashSecurityValue(factorId)
  const parsedCode = z.string().regex(/^\d{6}$/).safeParse(code)

  if (!parsedCode.success) {
    await recordSecurityEvent({
      eventType: 'mfa_verify_invalid_format',
      severity: 'medium',
      identifierHash: factorHash,
      ipAddress: ip,
    })
    return { error: 'Código inválido ou expirado.' }
  }

  const [ipLimited, factorLimited] = await Promise.all([
    isRateLimited('mfa_verify_ip', ip, 10, 5 * 60),
    isRateLimited('mfa_verify_factor', factorHash, 8, 5 * 60),
  ])

  if (ipLimited || factorLimited) {
    await recordSecurityEvent({
      eventType: 'mfa_verify_rate_limited',
      severity: 'high',
      identifierHash: factorHash,
      ipAddress: ip,
      metadata: { ipLimited, factorLimited },
    })
    return { error: 'Código inválido ou expirado.' }
  }
  
  const { data, error } = await supabase.auth.mfa.challengeAndVerify({
    factorId,
    code: parsedCode.data
  })

  if (error) {
    await recordSecurityEvent({
      eventType: 'mfa_verify_failed',
      severity: 'medium',
      identifierHash: factorHash,
      ipAddress: ip,
      metadata: { error: error.message },
    })
    return { error: 'Código inválido ou expirado.' }
  }

  await recordSecurityEvent({
    eventType: 'mfa_verify_success',
    severity: 'low',
    identifierHash: factorHash,
    ipAddress: ip,
  })

  return { success: true, data }
}

export async function unenrollMFA(factorId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Não autenticado')

  const limited = await isRateLimited('mfa_unenroll', user.id, 3, 60 * 60)
  if (limited) {
    await recordSecurityEvent({
      eventType: 'mfa_unenroll_rate_limited',
      severity: 'high',
      actorUserId: user.id,
    })
    throw new Error('Muitas tentativas de alterar 2FA. Aguarde e tente novamente.')
  }

  const { error } = await supabase.auth.mfa.unenroll({ factorId })
  
  if (error) throw new Error(error.message)

  await recordSecurityEvent({
    eventType: 'mfa_unenroll_success',
    severity: 'high',
    actorUserId: user.id,
    identifierHash: hashSecurityValue(factorId),
  })
  
  return { success: true }
}

export async function checkMFAStatus() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  
  if (error) return { currentLevel: 'aal1', nextLevel: 'aal1' }
  
  return data
}

export async function clearFocusAreaAction(): Promise<ActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'Não autenticado' }
  }

  const adminSupabase = createAdminClient()
  if (!adminSupabase) {
    return { success: false, error: 'Serviço indisponível no momento.' }
  }

  const { error } = await adminSupabase.from('session_errors').delete().eq('user_id', user.id)

  if (error) {
    console.error('Erro ao limpar área de foco:', error)
    return { success: false, error: 'Não foi possível limpar a área de foco.' }
  }

  revalidatePath('/history')
  revalidatePath('/problem-words')
  return { success: true }
}
