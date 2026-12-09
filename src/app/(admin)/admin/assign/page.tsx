'use client'

import styles from '@/features/admin/components/AdminWorkspace.module.css'
import DataLoadState from '@/components/ui/DataLoadState'

import { WorkspaceList } from '@/components/ui/WorkspacePagination'
import WorkspaceSections from '@/components/ui/WorkspaceSections'
import { useEffect, useRef, useState, useTransition } from 'react'
import type { LucideIcon } from 'lucide-react'
import { ArrowRight, Bookmark, Check, CheckCircle2, Flame, Pencil, Keyboard, Layers, Puzzle, Target, Mic, Headphones, Sprout, Timer, Trash2, Target as QuestIcon, CalendarClock, Users, Award, Zap } from 'lucide-react'
import AssignHeader from './AssignHeader'
import { createAssignment, createAssignmentTemplate, createScheduledReviewRule, createMemberGroup, deleteAssignment, deleteAllAssignments, deleteAssignmentTemplate, deleteMemberGroup, updateMemberGroup, updateScheduledReviewRule, createQuestAction, listQuestsAction, updateQuestAction, deleteQuestAction } from '@/app/actions'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { AdminMotionSection } from '@/features/admin/components/AdminMotion'
import { adminAssignAlertError, adminAssignAlertSuccess, dangerBtn, fieldClass, fieldLabel } from '@/features/admin/lib/adminAssignUi'
import { createClient } from '@/lib/supabase/client'
import { getAppDateString, shiftAppDate } from '@/lib/timezone'
import { parseScheduledReviewStatus } from '@/features/review/lib/reviewSchedules'
import { DEFAULT_REVIEW_SESSION_CARD_LIMIT } from '@/features/review/lib/reviewQueue'
import { notify } from '@/lib/toast'
import type { AssignmentTemplate, Card, MemberGroup, Pack, Profile } from '@/types/database.types'
import { stagger } from '@/lib/stagger'

const publicProfileColumns = 'id,username,role,created_at,updated_at,last_seen_at'

const gameModes = [
  { value: 'multiple_choice', label: 'Múltipla escolha', hint: 'Escolhe entre opções', icon: Target },
  { value: 'flashcard', label: 'Flashcard', hint: 'Vira a carta e se avalia', icon: Layers },
  { value: 'typing', label: 'Digitação', hint: 'Escreve a resposta', icon: Keyboard },
  { value: 'matching', label: 'Combinação', hint: 'Liga os pares', icon: Puzzle },
  { value: 'listening', label: 'Escuta', hint: 'Ouve e responde', icon: Headphones },
  { value: 'speaking', label: 'Fala', hint: 'Responde em voz alta', icon: Mic },
]

const weekdayLabelMap: Record<number, string> = {
  0: 'Dom', 1: 'Seg', 2: 'Ter', 3: 'Qua', 4: 'Qui', 5: 'Sex', 6: 'Sáb',
}
// Monday first, the way the week reads in Brazil. Values stay the 0 (Sunday) to 6 the rule stores.
const weekdayOrder = ['1', '2', '3', '4', '5', '6', '0']
const workdays = ['1', '2', '3', '4', '5']

const questTypes: { value: string; label: string; hint: string; unit: [string, string]; icon: LucideIcon }[] = [
  { value: 'any_session', label: 'Qualquer lição', hint: 'Lições em qualquer modo', unit: ['lição', 'lições'], icon: Layers },
  { value: 'listening_game', label: 'Escuta', hint: 'Lições no modo Escuta', unit: ['lição', 'lições'], icon: Headphones },
  { value: 'speaking_game', label: 'Fala', hint: 'Lições no modo Fala', unit: ['lição', 'lições'], icon: Mic },
  { value: 'perfect_accuracy', label: 'Sem erros', hint: 'Lições com 100% de acerto', unit: ['lição', 'lições'], icon: CheckCircle2 },
  { value: 'blitz_session', label: 'Blitz', hint: 'Partidas de Blitz', unit: ['partida', 'partidas'], icon: Zap },
  { value: 'blitz_combo', label: 'Combo no Blitz', hint: 'A meta é o combo mínimo', unit: ['combo', 'combo'], icon: Flame },
]

/** The mission in one sentence, split so the last words can sit in italic: ["3 lições de", "Escuta"]. */
function questTitle(type: string, target: number): [string, string] {
  const n = Number.isFinite(target) && target > 0 ? target : 0
  const lessons = n === 1 ? 'lição' : 'lições'
  switch (type) {
    case 'listening_game': return [`${n} ${lessons} de`, 'Escuta']
    case 'speaking_game': return [`${n} ${lessons} de`, 'Fala']
    case 'perfect_accuracy': return [`${n} ${lessons} com`, '100% de acerto']
    case 'blitz_session': return [`${n} ${n === 1 ? 'partida' : 'partidas'} de`, 'Blitz']
    case 'blitz_combo': return [`Combo de ${n} no`, 'Blitz']
    default: return [`Completar ${n}`, lessons]
  }
}

function formatDay(value?: string | null) {
  if (!value) return ''
  const day = value.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day.split('-').reverse().join('/') : value
}

function initialOf(name?: string | null) {
  return (name?.trim().charAt(0) || '?').toUpperCase()
}

/** Brings the form back into view when a row is opened for editing, without the smooth scroll under reduced motion. */
function revealForm(element: HTMLElement | null) {
  if (!element) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  element.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
}

function AssignSectionHeading({
  badge,
  title,
  description,
}: {
  badge: string
  title: string
  description: string
  icon?: LucideIcon
}) {
  const words = title.trim().split(/\s+/)
  return (
    <div className="gm-admin-section-head">
      <p className="gm-eyebrow">{badge}</p>
      <h2 className="gm-h2">{words.slice(0, -1).join(' ')} <em>{words.at(-1)}.</em></h2>
      <p className="gm-note">{description}</p>
    </div>
  )
}

type PendingAdminConfirm =
  | { type: 'quest'; id: string }
  | { type: 'group'; id: string }
  | { type: 'template'; id: string }
  | { type: 'schedule'; id: string }

function DateInput({
  value,
  name,
  onChange,
}: {
  value: string
  name: string
  onChange: (value: string) => void
}) {
  const displayValue =
    value && value.includes('-')
      ? (() => {
          const [year, month, day] = value.split('-')
          return `${day}/${month}/${year}`
        })()
      : value || ''

  const parts = displayValue.split('/')
  const submittedValue =
    parts.length === 3 && parts[2].length === 4
      ? `${parts[2]}-${parts[1]}-${parts[0]}`
      : value

  return (
    <>
      <input type="hidden" name={name} value={submittedValue} />
      <input
        type="text"
        aria-label="Data da atribuição"
        placeholder="DD/MM/AAAA"
        maxLength={10}
        value={displayValue}
        onChange={(event) => {
          let nextValue = event.target.value.replace(/\D/g, '')
          if (nextValue.length > 2) nextValue = `${nextValue.substring(0, 2)}/${nextValue.substring(2)}`
          if (nextValue.length > 4) nextValue = `${nextValue.substring(0, 5)}/${nextValue.substring(5)}`

          const nextParts = nextValue.split('/')
          if (nextParts.length === 3 && nextParts[2].length === 4) {
            onChange(`${nextParts[2]}-${nextParts[1]}-${nextParts[0]}`)
          } else if (!nextValue) {
            onChange('')
          } else {
            onChange(nextValue)
          }
        }}
        className={fieldClass}
      />
    </>
  )
}

function relatedOne<T>(value:T|T[]|null|undefined):T|undefined { return Array.isArray(value)?value[0]:value??undefined }

export default function AssignPage() {
  type MemberOption = Pick<Profile, 'id' | 'username' | 'role'>
  type ScheduledReviewRule = { id: string; user_id: string | null; pack_id: string | null; status: string; profiles?: { username: string } | { username: string }[] | null; packs?: { name: string } | { name: string }[] | null }
  type MemberGroupRecord = MemberGroup & {
    member_group_members?: {
      user_id: string
      profiles?: Pick<Profile, 'id' | 'username'> | Pick<Profile, 'id' | 'username'>[] | null
    }[] | null
  }
  type AssignmentTemplateRecord = AssignmentTemplate & {
    packs?: Pick<Pack, 'id' | 'name'> | Pick<Pack, 'id' | 'name'>[] | null
  }
  type UserQuestRecord = {
    id: string
    user_id: string
    quest_type: string
    target: number
    progress: number
    status: string
    expires_at: string | null
    profiles?: { username: string } | null
  }
  const [members, setMembers] = useState<MemberOption[]>([])
  const [packs, setPacks] = useState<Pack[]>([])
  const [groupSnapshot,setGroupSnapshot]=useState<{name:string;description:string|null;memberIds:string[]} | null>(null)
  const [memberGroups, setMemberGroups] = useState<MemberGroupRecord[]>([])
  const [assignmentTemplates, setAssignmentTemplates] = useState<AssignmentTemplateRecord[]>([])
  const [userQuests, setUserQuests] = useState<UserQuestRecord[]>([])
  const [packCards, setPackCards] = useState<Card[]>([])
  const [cardsLoading, setCardsLoading] = useState(false)
  const [cardsError, setCardsError] = useState(false)
  const [cardsRevision, setCardsRevision] = useState(0)
  const [manualBadges, setManualBadges] = useState<{id: string, name: string, icon_name: string}[]>([])
  const [assignmentTargetId, setAssignmentTargetId] = useState('all')
  const [selectedAssignmentPackId, setSelectedAssignmentPackId] = useState('')
  const [selectedAssignmentGameMode, setSelectedAssignmentGameMode] = useState<'multiple_choice' | 'flashcard' | 'typing' | 'matching' | 'listening' | 'speaking'>('multiple_choice')
  const [assignmentDate, setAssignmentDate] = useState(() => getAppDateString())
  const [rewardBadgeId, setRewardBadgeId] = useState('')

  // Quest Form State
  const [questTargetId, setQuestTargetId] = useState('all')
  const [questType, setQuestType] = useState('any_session')
  const [questTargetValue, setQuestTargetValue] = useState('5')
  const [questExpiresAt, setQuestExpiresAt] = useState('')
  const [editingQuestId, setEditingQuestId] = useState<string | null>(null)

  const [selectedReviewUserId, setSelectedReviewUserId] = useState('')
  const [selectedReviewPackId, setSelectedReviewPackId] = useState('')
  const [selectedReviewCardIds, setSelectedReviewCardIds] = useState<string[]>([])
  const [selectedWeekdays, setSelectedWeekdays] = useState<string[]>([])
  const [reviewTime, setReviewTime] = useState('18:00')
  const [cardsPerRelease, setCardsPerRelease] = useState('10')
  const [reviewExpiresOn, setReviewExpiresOn] = useState('')
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null)
  const [editingMode, setEditingMode] = useState(false)
  const [scheduledReviews, setScheduledReviews] = useState<ScheduledReviewRule[]>([])
  const [scheduledReviewFilterUserId] = useState('all')
  const [isPending, startTransition] = useTransition()
  const [success, setSuccess] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [pendingConfirm, setPendingConfirm] = useState<PendingAdminConfirm | null>(null)
  const [timedMode, setTimedMode] = useState(false)
  const [timeLimitMinutes, setTimeLimitMinutes] = useState('10')
  const [templateName, setTemplateName] = useState('')
  const [templateDescription, setTemplateDescription] = useState('')
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null)
  const [groupName, setGroupName] = useState('')
  const [groupDescription, setGroupDescription] = useState('')
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<string[]>([])
  const groupFormRef = useRef<HTMLDivElement>(null)
  const questFormRef = useRef<HTMLDivElement>(null)
  const ruleFormRef = useRef<HTMLFormElement>(null)
  const [supabase] = useState(() => createClient())
  const [loadingData, setLoadingData] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [loadRevision, setLoadRevision] = useState(0)
  const loadGeneration = useRef(0)

  useEffect(() => {
    const version = ++loadGeneration.current
    async function loadData() {
      setLoadingData(true); setLoadError(false)
      try {
      const [membersRes, packsRes, schedulesRes, groupsRes, templatesRes, questsRes, badgesRes] = await Promise.all([
        supabase.from('profiles').select(publicProfileColumns).order('username'),
        supabase.from('packs').select('*').order('name'),
        supabase
          .from('assignments')
          .select('id,user_id,pack_id,status,profiles(username),packs(name)')
          .eq('game_mode', 'scheduled_review')
          .order('created_at', { ascending: false }),
        supabase
          .from('member_groups')
          .select('id,name,description,created_at,member_group_members(user_id,profiles(id,username))')
          .order('name'),
        supabase
          .from('assignment_templates')
          .select('id,name,description,pack_id,game_mode,time_limit_minutes,created_at,packs(id,name)')
          .order('created_at', { ascending: false }),
        // Mesma razão do refreshQuestList: a RLS esconderia as missões dos outros alunos.
        listQuestsAction(),
        supabase
          .from('badges')
          .select('id,name,icon_name')
          .eq('condition_type', 'manual_assignment')
          .order('target_value', { ascending: true }),
      ])

      if (version !== loadGeneration.current) return
      if ([membersRes,packsRes,schedulesRes,groupsRes,templatesRes,badgesRes].some(result => result.error) || !questsRes.success) throw new Error('Incomplete assignment data')
      if (membersRes.data) setMembers(membersRes.data as MemberOption[])
      if (packsRes.data) setPacks(packsRes.data as Pack[])
      if (schedulesRes.data) setScheduledReviews(schedulesRes.data as unknown as ScheduledReviewRule[])
      if (groupsRes.data) setMemberGroups(groupsRes.data as unknown as MemberGroupRecord[])
      if (templatesRes.data) setAssignmentTemplates(templatesRes.data as unknown as AssignmentTemplateRecord[])
      if (questsRes.success) setUserQuests(questsRes.quests as unknown as UserQuestRecord[])
      if (badgesRes.data) setManualBadges(badgesRes.data as {id: string, name: string, icon_name: string}[])
      } catch { if (version === loadGeneration.current) setLoadError(true) }
      finally { if (version === loadGeneration.current) setLoadingData(false) }
    }
    void loadData()
    const requests = loadGeneration
    return () => { requests.current++ }
  }, [supabase, loadRevision])

  useEffect(() => {
    let cancelled = false
    setPackCards([])
    setCardsError(false)
    if (!editingMode) setSelectedReviewCardIds([])
    if (!selectedReviewPackId) { setCardsLoading(false); return }
    setCardsLoading(true)
    async function loadPackCards() {
      try {
        const { data, error } = await supabase.from('cards').select('*')
          .eq('pack_id', selectedReviewPackId).order('created_at', { ascending: true })
        if (error) throw error
        if (!cancelled) setPackCards((data || []) as Card[])
      } catch { if (!cancelled) setCardsError(true) }
      finally { if (!cancelled) setCardsLoading(false) }
    }
    void loadPackCards()
    return () => { cancelled = true }
  }, [editingMode, selectedReviewPackId, supabase, cardsRevision])

  async function refreshGroupList() {
    const { data } = await supabase
      .from('member_groups')
      .select('id,name,description,created_at,member_group_members(user_id,profiles(id,username))')
      .order('name')

    if (!data) throw new Error('Não foi possível atualizar os grupos. Confira a lista antes de repetir a alteração.')
    if (data) setMemberGroups(data as unknown as MemberGroupRecord[])
  }

  async function refreshTemplateList() {
    const { data } = await supabase
      .from('assignment_templates')
      .select('id,name,description,pack_id,game_mode,time_limit_minutes,reward_badge_id,created_at,packs(id,name)')
      .order('created_at', { ascending: false })

    if (!data) throw new Error('Não foi possível atualizar os modelos. Confira a lista antes de repetir a alteração.')
    if (data) setAssignmentTemplates(data as unknown as AssignmentTemplateRecord[])
  }

  async function refreshQuestList() {
    // Pela action, não direto do navegador: a RLS de user_quests só devolve as missões do
    // próprio usuário, e um painel de admin precisa ver as que ele criou para os outros.
    const result = await listQuestsAction()
    if (!result.success) throw new Error('Não foi possível atualizar as missões. Confira a lista antes de repetir a alteração.')
    if (result.success) setUserQuests(result.quests as unknown as UserQuestRecord[])
  }

  function resetGroupForm() {
    setGroupSnapshot(null)
    setEditingGroupId(null)
    setGroupName('')
    setGroupDescription('')
    setSelectedGroupMemberIds([])
  }

  function resetQuestForm() {
    setEditingQuestId(null)
    setQuestTargetId('all')
    setQuestType('any_session')
    setQuestTargetValue('5')
    setQuestExpiresAt('')
  }

  async function handleQuestSubmit() {
    startTransition(async () => {
      setErrorMsg(null)

      try {
        const result = editingQuestId
          ? await updateQuestAction(editingQuestId, {
              quest_type: questType,
              target: Number.parseInt(questTargetValue, 10),
              expires_at: questExpiresAt || null,
            })
          : await createQuestAction({
              userId: questTargetId,
              questType,
              target: Number.parseInt(questTargetValue, 10),
              expiresAt: questExpiresAt || null,
            })

        if (result.success) {
          await refreshQuestList()
          resetQuestForm()
        } else {
          // Sem este ramo a action falhava em silêncio: ela devolve { success: false, error },
          // o `if` descartava, e o admin clicava em "Criar Missão" sem nada acontecer nem
          // aparecer. A página já mantinha `errorMsg` para os outros formulários.
          setErrorMsg(result.error || 'Não foi possível salvar a missão.')
        }
      } catch (error) {
        console.error('Quest operation failed', error)
        setErrorMsg(error instanceof Error ? error.message : 'Erro inesperado ao salvar a missão.')
      }
    })
  }

  function requireActionSuccess(result: unknown) {
    if (!result || typeof result !== 'object' || !('success' in result) || !result.success) {
      throw new Error(result && typeof result === 'object' && 'error' in result && typeof result.error === 'string' ? result.error : 'Não foi possível concluir a alteração. Tente novamente.')
    }
  }

  function runAdminAction(action: () => Promise<void>) {
    setErrorMsg(null)
    startTransition(async () => {
      try { await action() }
      catch (error) { setErrorMsg(error instanceof Error ? error.message : 'Não foi possível concluir a alteração. Tente novamente.') }
    })
  }

  async function handleDeleteQuest(questId: string) {
    setPendingConfirm(null)
    runAdminAction(async () => {
      const result = await deleteQuestAction(questId)
      requireActionSuccess(result)
      if (result.success) {
        await refreshQuestList()
      }
    })
  }

  function startEditingQuest(quest: UserQuestRecord) {
    setEditingQuestId(quest.id)
    setQuestTargetId(quest.user_id)
    setQuestType(quest.quest_type)
    setQuestTargetValue(String(quest.target))
    setQuestExpiresAt(quest.expires_at ? quest.expires_at.split('T')[0] : '')
  }

  const [showAssignConfirm, setShowAssignConfirm] = useState(false)

  async function handleSubmit(formData: FormData) {
    setSuccess(false)
    setErrorMsg(null)

    runAdminAction(async () => {
      try {
        const result = await createAssignment(formData)
        requireActionSuccess(result)
        if (result?.success) {
          setSuccess(true)
          setShowAssignConfirm(false)
          notify.success('Tarefa atribuída')
          setTimeout(() => setSuccess(false), 3000)
        } else if (result?.error) {
          notify.error('Verifique os campos')
          setErrorMsg(result.error)
        }
      } catch (error: unknown) {
        notify.error('Verifique os campos')
        setErrorMsg(error instanceof Error ? error.message : 'Erro inesperado')
      }
    })
  }

  function startEditingGroup(group: MemberGroupRecord) {
    setGroupSnapshot({name:group.name,description:group.description,memberIds:(group.member_group_members||[]).map(member=>member.user_id)})
    setEditingGroupId(group.id)
    setGroupName(group.name)
    setGroupDescription(group.description || '')
    setSelectedGroupMemberIds(
      (group.member_group_members || []).map((membership) => membership.user_id)
    )
  }

  async function handleGroupSubmit() {
    runAdminAction(async () => {
      try {
        if(editingGroupId&&!groupSnapshot)throw new Error('Reabra o grupo antes de salvar.')
        const result = editingGroupId
          ? await updateMemberGroup(editingGroupId, {
              name: groupName,
              description: groupDescription,
              memberIds: selectedGroupMemberIds,
            }, groupSnapshot!)
          : await createMemberGroup({
              name: groupName,
              description: groupDescription,
              memberIds: selectedGroupMemberIds,
            })

        requireActionSuccess(result)
        if (result?.success) {
          await refreshGroupList()
          resetGroupForm()
        }
      } catch (error: unknown) {
        setErrorMsg(error instanceof Error ? error.message : 'Não foi possível concluir a alteração. Tente novamente.')
      }
    })
  }

  async function handleDeleteGroup(groupId: string) {
    setPendingConfirm(null)
    runAdminAction(async () => {
      const result = await deleteMemberGroup(groupId)
      requireActionSuccess(result)
      if (result?.success) {
        await refreshGroupList()
        if (editingGroupId === groupId) resetGroupForm()
      }
    })
  }

  async function handleSaveTemplate() {
    runAdminAction(async () => {
      try {
        const result = await createAssignmentTemplate({
          name: templateName,
          description: templateDescription,
          packId: selectedAssignmentPackId,
          gameMode: selectedAssignmentGameMode,
          timeLimitMinutes: timedMode ? Number.parseInt(timeLimitMinutes || '0', 10) || null : null,
          rewardBadgeId: rewardBadgeId || null,
        })

        requireActionSuccess(result)
        if (result?.success) {
          await refreshTemplateList()
          setTemplateName('')
          setTemplateDescription('')
          setRewardBadgeId('')
        }
      } catch (error: unknown) {
        setErrorMsg(error instanceof Error ? error.message : 'Não foi possível concluir a alteração. Tente novamente.')
      }
    })
  }

  async function handleDeleteTemplate(templateId: string) {
    setPendingConfirm(null)
    runAdminAction(async () => {
      const result = await deleteAssignmentTemplate(templateId)
      requireActionSuccess(result)
      if (result?.success) {
        await refreshTemplateList()
      }
    })
  }

  async function handleDeleteSchedule(scheduleId: string) {
    setPendingConfirm(null)
    runAdminAction(async () => {
      const result = await deleteAssignment(scheduleId)
      requireActionSuccess(result)
      if (result?.success) {
        setScheduledReviews((curr) => curr.filter((item) => item.id !== scheduleId))
      }
    })
  }

  function applyTemplate(template: AssignmentTemplateRecord) {
    setSelectedAssignmentPackId(template.pack_id)
    setSelectedAssignmentGameMode(template.game_mode as 'multiple_choice' | 'flashcard' | 'typing' | 'matching' | 'listening' | 'speaking')
    setTimedMode(Boolean(template.time_limit_minutes))
    setTimeLimitMinutes(template.time_limit_minutes ? String(template.time_limit_minutes) : '10')
  }

  async function handleScheduleSubmit(formData: FormData) {
    if (cardsLoading || cardsError) return
    runAdminAction(async () => {
      try {
        const finalResult = editingRuleId
          ? await updateScheduledReviewRule(editingRuleId, formData)
          : await createScheduledReviewRule(formData)

        requireActionSuccess(finalResult)
        if (finalResult?.success) {
          setEditingMode(false)

          const schedulesRes = await supabase
            .from('assignments')
            .select('id,user_id,pack_id,status,profiles(username),packs(name)')
            .eq('game_mode', 'scheduled_review')
            .order('created_at', { ascending: false })

          if (schedulesRes.error) throw new Error('Não foi possível atualizar as regras. Confira a lista antes de repetir a alteração.')
          if (schedulesRes.data) setScheduledReviews(schedulesRes.data as unknown as ScheduledReviewRule[])
          resetScheduleForm()
        }
      } catch (error: unknown) {
        setErrorMsg(error instanceof Error ? error.message : 'Não foi possível concluir a alteração. Tente novamente.')
      }
    })
  }

  const filteredScheduledReviews = scheduledReviews.filter((schedule) =>
    scheduledReviewFilterUserId === 'all' ? true : schedule.user_id === scheduledReviewFilterUserId
  )
  const activeScheduledReviews = filteredScheduledReviews.filter((schedule) => parseScheduledReviewStatus(schedule.status)?.active).length

  function resetScheduleForm() {
    setEditingRuleId(null)
    setEditingMode(false)
    setSelectedReviewUserId('')
    setSelectedReviewPackId('')
    setSelectedReviewCardIds([])
    setSelectedWeekdays([])
    setReviewTime('18:00')
    setCardsPerRelease('10')
    setReviewExpiresOn('')
  }

  function startEditingRule(schedule: ScheduledReviewRule) {
    const meta = parseScheduledReviewStatus(schedule.status)
    if (!meta) return
    setEditingRuleId(schedule.id)
    setEditingMode(true)
    setSelectedReviewUserId(schedule.user_id || '')
    setSelectedReviewPackId(schedule.pack_id || '')
    setSelectedWeekdays(meta.weekdays.map(String))
    setReviewTime(meta.time)
    setCardsPerRelease(String(Math.min(meta.cardsPerRelease, DEFAULT_REVIEW_SESSION_CARD_LIMIT)))
    setReviewExpiresOn(meta.expiresOn || '')
    setSelectedReviewCardIds(meta.cardIds)
  }

  const activeQuests = userQuests.filter((quest) => quest.status !== 'completed').length
  const assignToday = getAppDateString()
  const assignTomorrow = shiftAppDate(assignToday, 1)
  const assignPackName = packs.find(p => p.id === selectedAssignmentPackId)?.name
  const assignModeLabel = gameModes.find(m => m.value === selectedAssignmentGameMode)?.label ?? 'Prática'
  const assignBadgeName = manualBadges.find(badge => badge.id === rewardBadgeId)?.name
  const assignTargetLabel = assignmentTargetId === 'all'
    ? 'Todos os membros'
    : assignmentTargetId.startsWith('group:')
      ? `Grupo ${memberGroups.find(g => `group:${g.id}` === assignmentTargetId)?.name ?? ''}`.trim()
      : members.find(m => m.id === assignmentTargetId)?.username ?? 'Um membro'
  const assignDateLabel = assignmentDate === assignToday
    ? 'Hoje'
    : assignmentDate === assignTomorrow
      ? 'Amanhã'
      : /^\d{4}-\d{2}-\d{2}$/.test(assignmentDate) ? assignmentDate.split('-').reverse().join('/') : assignmentDate || 'Sem data'

  const questInAWeek = shiftAppDate(assignToday, 7)
  const questUnit = questTypes.find((type) => type.value === questType) ?? questTypes[0]
  const questUnitLabel = questUnit.unit[Number.parseInt(questTargetValue, 10) === 1 ? 0 : 1]
  const [questLead, questEm] = questTitle(questType, Number.parseInt(questTargetValue, 10))
  const questTargetLabel = questTargetId === 'all' ? 'Todos os membros' : members.find(m => m.id === questTargetId)?.username ?? 'Um membro'
  const reviewPackName = packs.find(p => p.id === selectedReviewPackId)?.name
  const reviewTargetLabel = selectedReviewUserId === 'all'
    ? 'Todos os membros'
    : selectedReviewUserId ? members.find(m => m.id === selectedReviewUserId)?.username ?? 'Um membro' : 'Escolha um membro'
  const reviewDaysLabel = selectedWeekdays.length === 7
    ? 'Todos os dias'
    : selectedWeekdays.length ? weekdayOrder.filter(d => selectedWeekdays.includes(d)).map(d => weekdayLabelMap[Number(d)]).join(', ') : 'Escolha os dias'

  if (loadingData || loadError) return <DataLoadState title="Atribuições" loading={loadingData} onRetry={() => setLoadRevision(value => value + 1)} />

  return (
    <div className="gm gm--wide gm-admin gm-admin-tools gm-admin-assign" data-granola="admin">
          <AssignHeader
            groupCount={memberGroups.length}
            templateCount={assignmentTemplates.length}
            activeRulesCount={activeScheduledReviews}
            questCount={activeQuests}
          />

        <dl className="gm-stats gm-admin-stats" aria-label="Resumo das atribuições">
          <div><dt>Membros</dt><dd>{members.length}</dd></div>
          <div><dt>Packs</dt><dd>{packs.length}</dd></div>
          <div><dt>Grupos</dt><dd>{memberGroups.length}</dd></div>
          <div><dt>Modelos</dt><dd>{assignmentTemplates.length}</dd></div>
          <div><dt>Regras ativas</dt><dd>{activeScheduledReviews}</dd></div>
          <div><dt>Missões</dt><dd>{activeQuests}</dd></div>
        </dl>

        {errorMsg && <div role="alert" className={adminAssignAlertError}>{errorMsg}</div>}

<WorkspaceSections label="Organização das atribuições" tabs={[{"id":"atribuir","label":"Atribuir","description":"Escolha o conteúdo, os alunos e o modo de prática.","icon":"assign","anchors":["assign-form"]},{"id":"equipes","label":"Grupos","description":"Organize alunos para atribuir atividades em conjunto.","icon":"users","anchors":["grupos"]},{"id":"missoes","label":"Missões","description":"Defina objetivos e acompanhe as missões criadas.","icon":"target","anchors":[]},{"id":"revisoes","label":"Programar","description":"Configure revisões recorrentes e gerencie suas regras.","icon":"calendar","anchors":[]}]} >
<div className="workspace-panel-stack"><AdminMotionSection>
      <form action={handleSubmit} className="gc-assign" id="assign-form">

        {success && (
          <div role="status" className={`${adminAssignAlertSuccess} gc-assign-sent`}>
            <CheckCircle2 size={18} aria-hidden="true" /> Tarefa enviada
          </div>
        )}

        <details className="workspace-disclosure gc-assign-templates">
          <summary><span>Modelos salvos</span><span className="gm-head-meta">{assignmentTemplates.length}</span></summary>
          <div>
            {assignmentTemplates.length > 0 ? (
              <ul className="gc-assign-template-list" role="list">
                {assignmentTemplates.map((template) => (
                  <li key={template.id} className="gc-assign-template">
                    <span className="gc-assign-template-icon" aria-hidden="true"><Bookmark size={16} strokeWidth={1.7} /></span>
                    <div className="gc-assign-template-copy">
                      <strong>{template.name}</strong>
                      <small>{relatedOne(template.packs)?.name || 'Pack'} · {gameModes.find(m => m.value === template.game_mode)?.label}{template.time_limit_minutes ? ` · ${template.time_limit_minutes} min` : ''}</small>
                    </div>
                    <button type="button" onClick={() => applyTemplate(template)} className="gm-row-action" aria-label={`Aplicar o modelo ${template.name}`}>Aplicar</button>
                    <button type="button" onClick={() => setPendingConfirm({ type: 'template', id: template.id })} className="gc-assign-icon-button" aria-label={`Remover o modelo ${template.name}`}><Trash2 size={15} aria-hidden="true" /></button>
                  </li>
                ))}
              </ul>
            ) : <p className="gm-note">Nenhum modelo salvo ainda. Monte a tarefa abaixo e guarde aqui as que você repete.</p>}

            <div className="gc-assign-template-save">
              <p className={fieldLabel}>Guardar a tarefa abaixo como modelo</p>
              <div className="gc-assign-template-fields">
                <input value={templateName} onChange={(e) => setTemplateName(e.target.value)} aria-label="Nome do modelo" placeholder="Nome do modelo" className={fieldClass} />
                <input value={templateDescription} onChange={(e) => setTemplateDescription(e.target.value)} aria-label="Contexto do modelo" placeholder="Contexto" className={fieldClass} />
                <button type="button" onClick={handleSaveTemplate} disabled={isPending || !templateName || !selectedAssignmentPackId} className="g-pill g-pill--ghost">
                  Salvar modelo
                </button>
              </div>
            </div>
          </div>
        </details>

        <ol className="gc-assign-steps" role="list">
          <li className="gc-assign-step">
            <span className="gc-assign-num" aria-hidden="true">01</span>
            <div className="gc-assign-body">
              <h3 className="gc-assign-title">Para quem</h3>
              <label htmlFor="admin-assign-field-1" className={fieldLabel}>Membro ou grupo</label>
              <select id="admin-assign-field-1" name="user_id" required className={fieldClass} value={assignmentTargetId} onChange={(e) => setAssignmentTargetId(e.target.value)}>
                <option value="all">Todos os membros</option>
                {memberGroups.length > 0 && (
                  <optgroup label="Grupos">
                    {memberGroups.map(g => <option key={g.id} value={`group:${g.id}`}>{g.name}</option>)}
                  </optgroup>
                )}
                <optgroup label="Membros">
                  {members.map(m => <option key={m.id} value={m.id}>{m.username}</option>)}
                </optgroup>
              </select>
            </div>
          </li>

          <li className="gc-assign-step">
            <span className="gc-assign-num" aria-hidden="true">02</span>
            <div className="gc-assign-body">
              <h3 className="gc-assign-title">O que praticar</h3>
              <label htmlFor="admin-assign-field-2" className={fieldLabel}>Pack de cartas</label>
              <select id="admin-assign-field-2" name="pack_id" required className={fieldClass} value={selectedAssignmentPackId} onChange={(e) => setSelectedAssignmentPackId(e.target.value)}>
                <option value="">Escolha um pack</option>
                {packs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          </li>

          <li className="gc-assign-step">
            <span className="gc-assign-num" aria-hidden="true">03</span>
            <fieldset className="gc-assign-body gc-assign-modes">
              <legend className="gc-assign-title">Como praticar</legend>
              <div className="gc-assign-mode-grid" {...stagger({ variant: 'pop', delay: 80, step: 45 })}>
                {gameModes.map((mode) => {
                  const Icon = mode.icon
                  const active = selectedAssignmentGameMode === mode.value
                  return (
                    <label key={mode.value} className="gc-assign-mode" data-on={active || undefined}>
                      <input type="radio" name="game_mode" value={mode.value} checked={active} onChange={() => setSelectedAssignmentGameMode(mode.value as 'multiple_choice' | 'flashcard' | 'typing' | 'matching' | 'listening' | 'speaking')} className="sr-only" />
                      <span className="gc-assign-mode-icon" aria-hidden="true"><Icon size={18} strokeWidth={1.7} /></span>
                      <span className="gc-assign-mode-copy"><strong>{mode.label}</strong><small>{mode.hint}</small></span>
                      <span className="gc-assign-mode-check" aria-hidden="true"><Check size={12} strokeWidth={2.4} /></span>
                    </label>
                  )
                })}
              </div>
            </fieldset>
          </li>

          <li className="gc-assign-step">
            <span className="gc-assign-num" aria-hidden="true">04</span>
            <div className="gc-assign-body">
              <h3 className="gc-assign-title">Quando</h3>
              <p className={fieldLabel} aria-hidden="true">Data da atribuição</p>
              <div className="gc-assign-when">
                <DateInput value={assignmentDate} onChange={setAssignmentDate} name="assigned_date" />
                <div className="gc-assign-quick" role="group" aria-label="Atalhos de data">
                  <button type="button" aria-pressed={assignmentDate === assignToday} onClick={() => setAssignmentDate(assignToday)}>Hoje</button>
                  <button type="button" aria-pressed={assignmentDate === assignTomorrow} onClick={() => setAssignmentDate(assignTomorrow)}>Amanhã</button>
                </div>
              </div>
              <div className="gc-assign-timer" data-on={timedMode || undefined}>
                <label className="gc-switch">
                  <input type="checkbox" role="switch" name="timed" checked={timedMode} onChange={(e) => setTimedMode(e.target.checked)} />
                  <span className="gc-switch-track" aria-hidden="true"><span className="gc-switch-knob" /></span>
                  <span className="gc-switch-copy"><strong>Cronômetro</strong><small>{timedMode ? 'A tarefa termina quando o tempo acaba.' : 'Sem limite de tempo.'}</small></span>
                </label>
                {timedMode && (
                  <label className="gc-assign-minutes">
                    <input type="number" inputMode="numeric" min={1} aria-label="Limite de tempo em minutos" name="time_limit_minutes" value={timeLimitMinutes} onChange={(e) => setTimeLimitMinutes(e.target.value)} />
                    <span aria-hidden="true">min</span>
                  </label>
                )}
              </div>
            </div>
          </li>

          <li className="gc-assign-step">
            <span className="gc-assign-num" aria-hidden="true">05</span>
            <div className="gc-assign-body">
              <h3 className="gc-assign-title">Recompensa <small>opcional</small></h3>
              <label htmlFor="admin-assign-field-reward" className={fieldLabel}>Medalha</label>
              <select
                id="admin-assign-field-reward"
                name="reward_badge_id"
                value={rewardBadgeId}
                onChange={(e) => setRewardBadgeId(e.target.value)}
                className={fieldClass}
              >
                <option value="">Nenhuma (missão normal)</option>
                {manualBadges.map((badge) => (
                  <option key={badge.id} value={badge.id}>
                    {badge.name}
                  </option>
                ))}
              </select>
              <p className="gm-note">Use em missões difíceis. A medalha fica no progresso do aluno quando ele completa a missão.</p>
            </div>
          </li>
        </ol>

        <div className="gc-next gc-assign-summary" data-confirm={showAssignConfirm || undefined}>
          <span className="gc-next-label">{showAssignConfirm ? 'Confira e envie' : 'Resumo da tarefa'}</span>
          <h2 key={`${selectedAssignmentGameMode}:${selectedAssignmentPackId}`}>
            {assignPackName ? <>{assignModeLabel} com <em>{assignPackName}</em></> : <>Escolha um pack <em>para começar.</em></>}
          </h2>
          <ul className="gc-assign-facts" role="list">
            <li><Users size={15} aria-hidden="true" />{assignTargetLabel}</li>
            <li><CalendarClock size={15} aria-hidden="true" />{assignDateLabel}</li>
            {timedMode && <li><Timer size={15} aria-hidden="true" />{timeLimitMinutes || '0'} min</li>}
            {assignBadgeName && <li><Award size={15} aria-hidden="true" />{assignBadgeName}</li>}
          </ul>
          <div className="gm-actions">
            {!showAssignConfirm ? (
              <button type="button" onClick={() => setShowAssignConfirm(true)} disabled={isPending || !selectedAssignmentPackId} className="g-pill">
                Atribuir tarefa<ArrowRight size={18} aria-hidden="true" />
              </button>
            ) : (
              <>
                <button type="submit" disabled={isPending} className="g-pill">
                  {isPending ? 'Enviando…' : 'Confirmar envio'}<ArrowRight size={18} aria-hidden="true" />
                </button>
                <button type="button" onClick={() => setShowAssignConfirm(false)} className="gm-link">Cancelar</button>
              </>
            )}
          </div>
          <Sprout className="gc-next-leaf" strokeWidth={1} aria-hidden="true" />
        </div>

        <div className="gc-assign-danger"><ClearAllAssignmentsButton isPending={isPending} /></div>
      </form>
        </AdminMotionSection></div>
<div className="workspace-panel-stack"><AdminMotionSection>
      <section className="gc-assign gc-tool" id="grupos">
        <AssignSectionHeading
          badge="Grupos"
          title="Grupos de alunos"
          description="Junte alunos para mandar a mesma tarefa para todos de uma vez."
        />

        <div className="gc-tool-form" ref={groupFormRef} data-editing={editingGroupId ? '' : undefined}>
          <ol className="gc-assign-steps" role="list">
            <li className="gc-assign-step">
              <span className="gc-assign-num" aria-hidden="true">01</span>
              <div className="gc-assign-body">
                <h3 className="gc-assign-title">Nome</h3>
                <div className="gc-tool-pair">
                  <input value={groupName} onChange={(e) => setGroupName(e.target.value)} aria-label="Nome do grupo" placeholder="Nome do grupo" className={fieldClass} />
                  <input value={groupDescription} onChange={(e) => setGroupDescription(e.target.value)} aria-label="Objetivo ou nível do grupo" placeholder="Objetivo ou nível" className={fieldClass} />
                </div>
              </div>
            </li>

            <li className="gc-assign-step">
              <span className="gc-assign-num" aria-hidden="true">02</span>
              <fieldset className="gc-assign-body">
                <legend className="gc-assign-title">Quem entra <small>{selectedGroupMemberIds.length} de {members.length}</small></legend>
                {members.length > 0 ? (
                  <>
                    <div className="gc-assign-quick" role="group" aria-label="Seleção rápida de membros">
                      <button type="button" aria-pressed={selectedGroupMemberIds.length === members.length} onClick={() => setSelectedGroupMemberIds(members.map((m) => m.id))}>Todos</button>
                      <button type="button" aria-pressed={selectedGroupMemberIds.length === 0} onClick={() => setSelectedGroupMemberIds([])}>Nenhum</button>
                    </div>
                    <div className="gc-pick">
                      {members.map((m) => {
                        const on = selectedGroupMemberIds.includes(m.id)
                        return (
                          <label key={m.id} className="gc-pick-item" data-on={on || undefined}>
                            <span className="gc-pick-avatar" aria-hidden="true">{initialOf(m.username)}</span>
                            <span className="gc-pick-name">{m.username}</span>
                            <input type="checkbox" className="gc-check" checked={on} onChange={(e) => setSelectedGroupMemberIds(curr => e.target.checked ? [...curr, m.id] : curr.filter(id => id !== m.id))} />
                          </label>
                        )
                      })}
                    </div>
                  </>
                ) : <p className="gm-note">Ainda não há membros para colocar no grupo.</p>}
              </fieldset>
            </li>
          </ol>

          <div className="gc-next gc-assign-summary">
            <span className="gc-next-label">{editingGroupId ? 'Editando grupo' : 'Novo grupo'}</span>
            <h2>{groupName.trim() ? <>Grupo <em>{groupName.trim()}</em></> : <>Dê um nome <em>ao grupo.</em></>}</h2>
            <ul className="gc-assign-facts" role="list">
              <li><Users size={15} aria-hidden="true" />{selectedGroupMemberIds.length} {selectedGroupMemberIds.length === 1 ? 'aluno' : 'alunos'}</li>
              {groupDescription.trim() && <li><Target size={15} aria-hidden="true" />{groupDescription.trim()}</li>}
            </ul>
            <div className="gm-actions">
              <button type="button" onClick={handleGroupSubmit} disabled={isPending || !groupName.trim()} className="g-pill">
                {editingGroupId ? 'Salvar grupo' : 'Criar grupo'}<ArrowRight size={18} aria-hidden="true" />
              </button>
              {editingGroupId && <button type="button" onClick={resetGroupForm} className="gm-link">Cancelar edição</button>}
            </div>
            <Sprout className="gc-next-leaf" strokeWidth={1} aria-hidden="true" />
          </div>
        </div>

        <div className="gc-tool-list">
          <div className="gc-tool-list-head"><h3>Grupos criados</h3><span className="gm-head-meta">{memberGroups.length}</span></div>
          {memberGroups.length === 0 ? (
            <div className="gm-empty gc-tool-empty">
              <Users size={18} aria-hidden="true" />
              <p>Nenhum grupo ainda.<span>Crie o primeiro acima e ele aparece aqui.</span></p>
            </div>
          ) : (
            <WorkspaceList pageSize={4} className="gm-rows">
              {memberGroups.map((g, index) => {
                const people = g.member_group_members || []
                return (
                  <article key={g.id} className="gm-row gc-tool-row" data-state={editingGroupId === g.id ? 'current' : undefined}>
                    <span className="gm-row-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                    <div className="gm-row-copy">
                      <span className="gm-row-title">{g.name}</span>
                      <span className="gm-row-meta">{g.description ? `${g.description} · ` : ''}{people.length} {people.length === 1 ? 'aluno' : 'alunos'}</span>
                      {people.length > 0 && (
                        <ul className="gc-tool-people" role="list">
                          {people.map((m) => <li key={m.user_id}>{relatedOne(m.profiles)?.username || '…'}</li>)}
                        </ul>
                      )}
                    </div>
                    <div className="gc-tool-row-actions">
                      <button type="button" onClick={() => { startEditingGroup(g); revealForm(groupFormRef.current) }} className="gc-tool-icon" aria-label={`Editar grupo ${g.name}`}><Pencil size={15} aria-hidden="true" /></button>
                      <button type="button" onClick={() => setPendingConfirm({ type: 'group', id: g.id })} className="gc-assign-icon-button" aria-label={`Remover grupo ${g.name}`}><Trash2 size={15} aria-hidden="true" /></button>
                    </div>
                  </article>
                )
              })}
            </WorkspaceList>
          )}
        </div>
      </section>
        </AdminMotionSection></div>
<div className="workspace-panel-stack"><AdminMotionSection>
      <section className="gc-assign gc-tool">
        <AssignSectionHeading
          badge="Missões"
          title="Missões dos alunos"
          description="Metas curtas que o aluno vê no início e cumpre jogando. O progresso de cada uma aparece aqui."
        />

        <div className="gc-tool-form" ref={questFormRef} data-editing={editingQuestId ? '' : undefined}>
          <ol className="gc-assign-steps" role="list">
            <li className="gc-assign-step">
              <span className="gc-assign-num" aria-hidden="true">01</span>
              <div className="gc-assign-body">
                <h3 className="gc-assign-title">Para quem</h3>
                <label htmlFor="admin-assign-field-3" className={fieldLabel}>Membro</label>
                <select id="admin-assign-field-3" value={questTargetId} onChange={(e) => setQuestTargetId(e.target.value)} disabled={!!editingQuestId} className={fieldClass}>
                  <option value="all">Todos os membros</option>
                  {members.map(m => <option key={m.id} value={m.id}>{m.username}</option>)}
                </select>
                {editingQuestId && <p className="gm-note">O membro de uma missão já criada não muda. Para outra pessoa, crie uma missão nova.</p>}
              </div>
            </li>

            <li className="gc-assign-step">
              <span className="gc-assign-num" aria-hidden="true">02</span>
              <fieldset className="gc-assign-body gc-assign-modes">
                <legend className="gc-assign-title">Qual missão</legend>
                <div className="gc-assign-mode-grid" {...stagger({ variant: 'pop', delay: 80, step: 45 })}>
                  {questTypes.map((type) => {
                    const Icon = type.icon
                    const active = questType === type.value
                    return (
                      <label key={type.value} className="gc-assign-mode" data-on={active || undefined}>
                        <input type="radio" name="quest_type" value={type.value} checked={active} onChange={() => setQuestType(type.value)} className="sr-only" />
                        <span className="gc-assign-mode-icon" aria-hidden="true"><Icon size={18} strokeWidth={1.7} /></span>
                        <span className="gc-assign-mode-copy"><strong>{type.label}</strong><small>{type.hint}</small></span>
                        <span className="gc-assign-mode-check" aria-hidden="true"><Check size={12} strokeWidth={2.4} /></span>
                      </label>
                    )
                  })}
                </div>
              </fieldset>
            </li>

            <li className="gc-assign-step">
              <span className="gc-assign-num" aria-hidden="true">03</span>
              <div className="gc-assign-body">
                <h3 className="gc-assign-title">Meta e prazo</h3>
                <div className="gc-tool-pair">
                  <div className="gc-tool-field">
                    <label htmlFor="admin-assign-field-5" className={fieldLabel}>Meta</label>
                    <span className="gc-assign-minutes gc-tool-count">
                      <input id="admin-assign-field-5" type="number" inputMode="numeric" min={1} value={questTargetValue} onChange={(e) => setQuestTargetValue(e.target.value)} />
                      <span aria-hidden="true">{questUnitLabel}</span>
                    </span>
                  </div>
                  <div className="gc-tool-field">
                    <label htmlFor="admin-assign-field-6" className={fieldLabel}>Prazo</label>
                    <input id="admin-assign-field-6" type="date" value={questExpiresAt} onChange={(e) => setQuestExpiresAt(e.target.value)} className={fieldClass} />
                    <div className="gc-assign-quick" role="group" aria-label="Atalhos de prazo">
                      <button type="button" aria-pressed={!questExpiresAt} onClick={() => setQuestExpiresAt('')}>Sem prazo</button>
                      <button type="button" aria-pressed={questExpiresAt === assignTomorrow} onClick={() => setQuestExpiresAt(assignTomorrow)}>Amanhã</button>
                      <button type="button" aria-pressed={questExpiresAt === questInAWeek} onClick={() => setQuestExpiresAt(questInAWeek)}>7 dias</button>
                    </div>
                  </div>
                </div>
              </div>
            </li>
          </ol>

          <div className="gc-next gc-assign-summary">
            <span className="gc-next-label">{editingQuestId ? 'Editando missão' : 'Resumo da missão'}</span>
            <h2 key={questType}>{questLead} <em>{questEm}</em></h2>
            <ul className="gc-assign-facts" role="list">
              <li><Users size={15} aria-hidden="true" />{questTargetLabel}</li>
              <li><CalendarClock size={15} aria-hidden="true" />{questExpiresAt ? `Até ${formatDay(questExpiresAt)}` : 'Sem prazo'}</li>
            </ul>
            <div className="gm-actions">
              <button type="button" onClick={handleQuestSubmit} disabled={isPending || !(Number.parseInt(questTargetValue, 10) > 0)} className="g-pill">
                {editingQuestId ? 'Salvar missão' : 'Criar missão'}<ArrowRight size={18} aria-hidden="true" />
              </button>
              {editingQuestId && <button type="button" onClick={resetQuestForm} className="gm-link">Cancelar edição</button>}
            </div>
            <Sprout className="gc-next-leaf" strokeWidth={1} aria-hidden="true" />
          </div>
        </div>

        <div className="gc-tool-list">
          <div className="gc-tool-list-head"><h3>Missões criadas</h3><span className="gm-head-meta">{userQuests.length}</span></div>
          {userQuests.length === 0 ? (
            <div className="gm-empty gc-tool-empty">
              <QuestIcon size={18} aria-hidden="true" />
              <p>Nenhuma missão ainda.<span>Crie a primeira acima e acompanhe o progresso aqui.</span></p>
            </div>
          ) : (
            <WorkspaceList pageSize={4} className="gm-rows">
              {userQuests.map((q) => {
                const Icon = questTypes.find((type) => type.value === q.quest_type)?.icon ?? QuestIcon
                const [lead, em] = questTitle(q.quest_type, q.target)
                const done = q.status === 'completed'
                const ratio = q.target > 0 ? Math.min(1, Math.max(0, q.progress / q.target)) : 0
                return (
                  <article key={q.id} className="gm-row gc-tool-row" data-state={done ? 'done' : editingQuestId === q.id ? 'current' : undefined}>
                    <span className="gm-row-index" aria-hidden="true">{done ? <Check size={16} strokeWidth={2.2} /> : <Icon size={16} strokeWidth={1.8} />}</span>
                    <div className="gm-row-copy">
                      <span className="gm-row-title">{lead} {em}</span>
                      <span className="gm-row-meta">{q.profiles?.username || '—'} · {q.expires_at ? `até ${formatDay(q.expires_at)}` : 'sem prazo'}{done ? ' · concluída' : ''}</span>
                      <div className="gc-tool-progress">
                        <span className="gm-meter" aria-hidden="true"><span style={{ transform: `scaleX(${ratio})` }} /></span>
                        <small>{q.progress} / {q.target}</small>
                      </div>
                    </div>
                    <div className="gc-tool-row-actions">
                      <button type="button" onClick={() => { startEditingQuest(q); revealForm(questFormRef.current) }} className="gc-tool-icon" aria-label="Editar missão"><Pencil size={15} aria-hidden="true" /></button>
                      <button type="button" onClick={() => setPendingConfirm({ type: 'quest', id: q.id })} className="gc-assign-icon-button" aria-label="Excluir missão"><Trash2 size={15} aria-hidden="true" /></button>
                    </div>
                  </article>
                )
              })}
            </WorkspaceList>
          )}
        </div>
      </section>
        </AdminMotionSection></div>
<div className="workspace-panel-stack"><AdminMotionSection>
      <section className="gc-assign gc-tool">
        <AssignSectionHeading
          badge="Revisão automática"
          title="Revisões programadas"
          description="Escolha as cartas e os dias. O aluno recebe a revisão no horário marcado, sem você precisar lembrar."
        />

        <form action={handleScheduleSubmit} className="gc-tool-form" ref={ruleFormRef} data-editing={editingRuleId ? '' : undefined}>
          <ol className="gc-assign-steps" role="list">
            <li className="gc-assign-step">
              <span className="gc-assign-num" aria-hidden="true">01</span>
              <div className="gc-assign-body">
                <h3 className="gc-assign-title">Para quem</h3>
                <label htmlFor="admin-assign-field-7" className={fieldLabel}>Membro</label>
                <select id="admin-assign-field-7" name="review_user_id" required className={fieldClass} value={selectedReviewUserId} onChange={(e) => setSelectedReviewUserId(e.target.value)}>
                  <option value="">Escolha um membro</option>
                  <option value="all">Todos os membros</option>
                  {members.map(m => <option key={m.id} value={m.id}>{m.username}</option>)}
                </select>
              </div>
            </li>

            <li className="gc-assign-step">
              <span className="gc-assign-num" aria-hidden="true">02</span>
              <div className="gc-assign-body">
                <h3 className="gc-assign-title">Qual pack</h3>
                <label htmlFor="admin-assign-field-8" className={fieldLabel}>Pack de cartas</label>
                <select id="admin-assign-field-8" name="review_pack_id" required className={fieldClass} value={selectedReviewPackId} onChange={(e) => setSelectedReviewPackId(e.target.value)}>
                  <option value="">Escolha um pack</option>
                  {packs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            </li>

            <li className="gc-assign-step">
              <span className="gc-assign-num" aria-hidden="true">03</span>
              <fieldset className="gc-assign-body">
                <legend className="gc-assign-title">Quais cartas {selectedReviewPackId && <small>{selectedReviewCardIds.length} de {packCards.length}</small>}</legend>
                {!selectedReviewPackId ? (
                  <p className="gm-note">Escolha um pack para ver as cartas dele.</p>
                ) : (
                  <>
                    <div className="gc-assign-quick" role="group" aria-label="Seleção rápida de cartas">
                      <button type="button" disabled={!packCards.length} aria-pressed={packCards.length > 0 && selectedReviewCardIds.length === Math.min(10, packCards.length) && packCards.slice(0, 10).every(c => selectedReviewCardIds.includes(c.id))} onClick={() => setSelectedReviewCardIds(packCards.slice(0, 10).map(c => c.id))}>10 primeiras</button>
                      <button type="button" disabled={!packCards.length} aria-pressed={packCards.length > 0 && selectedReviewCardIds.length === packCards.length} onClick={() => setSelectedReviewCardIds(packCards.map(c => c.id))}>Todas</button>
                      <button type="button" disabled={!packCards.length} aria-pressed={packCards.length > 0 && selectedReviewCardIds.length === 0} onClick={() => setSelectedReviewCardIds([])}>Nenhuma</button>
                    </div>
                    {cardsLoading && <p role="status" className="gc-tool-wait">Carregando cartas…</p>}
                    {cardsError && (
                      <div role="alert" className={`${adminAssignAlertError} gc-tool-alert`} data-tone="error">
                        Não foi possível carregar as cartas.
                        <button type="button" className="gm-row-action" onClick={() => setCardsRevision(value => value + 1)}>Tentar de novo</button>
                      </div>
                    )}
                    {!cardsLoading && !cardsError && packCards.length === 0 && <p className="gm-note">Este pack ainda não tem cartas.</p>}
                    {packCards.length > 0 && (
                      <div className="gc-pick gc-pick--cards">
                        {packCards.map(c => {
                          const on = selectedReviewCardIds.includes(c.id)
                          return (
                            <label key={c.id} className="gc-pick-item" data-on={on || undefined}>
                              <span className="gc-pick-copy"><strong>{c.english_phrase}</strong><small>{c.portuguese_translation}</small></span>
                              <input type="checkbox" name="review_card_ids" value={c.id} className="gc-check" checked={on} onChange={(e) => setSelectedReviewCardIds(curr => e.target.checked ? [...curr, c.id] : curr.filter(id => id !== c.id))} />
                            </label>
                          )
                        })}
                      </div>
                    )}
                  </>
                )}
              </fieldset>
            </li>

            <li className="gc-assign-step">
              <span className="gc-assign-num" aria-hidden="true">04</span>
              <fieldset className="gc-assign-body">
                <legend className="gc-assign-title">Quando</legend>
                <div className="gc-days" {...stagger({ variant: 'pop', delay: 60, step: 40 })}>
                  {weekdayOrder.map(d => {
                    const active = selectedWeekdays.includes(d)
                    return (
                      <label key={d} className="gc-day" data-on={active || undefined}>
                        <input type="checkbox" name="review_weekdays" value={d} checked={active} onChange={(e) => setSelectedWeekdays(curr => e.target.checked ? [...curr, d] : curr.filter(x => x !== d))} className="sr-only" />
                        <span>{weekdayLabelMap[Number(d)]}</span>
                      </label>
                    )
                  })}
                </div>
                <div className="gc-assign-quick" role="group" aria-label="Atalhos de dias">
                  <button type="button" aria-pressed={selectedWeekdays.length === 5 && workdays.every(d => selectedWeekdays.includes(d))} onClick={() => setSelectedWeekdays(workdays)}>Dias úteis</button>
                  <button type="button" aria-pressed={selectedWeekdays.length === 7} onClick={() => setSelectedWeekdays(weekdayOrder)}>Todos os dias</button>
                </div>
                <div className="gc-tool-pair gc-tool-pair--gap">
                  <div className="gc-tool-field">
                    <label htmlFor="admin-assign-field-9" className={fieldLabel}>Horário</label>
                    <input id="admin-assign-field-9" type="time" name="review_time" value={reviewTime} onChange={(e) => setReviewTime(e.target.value)} className={fieldClass} />
                  </div>
                  <div className="gc-tool-field">
                    <label htmlFor="admin-assign-field-11" className={fieldLabel}>Termina em (opcional)</label>
                    <input id="admin-assign-field-11" type="date" name="review_expires_on" value={reviewExpiresOn} onChange={(e) => setReviewExpiresOn(e.target.value)} className={fieldClass} />
                  </div>
                </div>
              </fieldset>
            </li>

            <li className="gc-assign-step">
              <span className="gc-assign-num" aria-hidden="true">05</span>
              <div className="gc-assign-body">
                <h3 className="gc-assign-title">Quantas por vez</h3>
                <label htmlFor="admin-assign-field-10" className={fieldLabel}>Cartas em cada revisão</label>
                <span className="gc-assign-minutes gc-tool-count">
                  <input id="admin-assign-field-10" type="number" inputMode="numeric" name="cards_per_release" min={1} max={DEFAULT_REVIEW_SESSION_CARD_LIMIT} value={cardsPerRelease} onChange={(e) => setCardsPerRelease(e.target.value)} />
                  <span aria-hidden="true">cartas</span>
                </span>
                <p className="gm-note">Até {DEFAULT_REVIEW_SESSION_CARD_LIMIT} por revisão. As que sobrarem entram nas próximas.</p>
              </div>
            </li>
          </ol>

          <div className="gc-next gc-assign-summary">
            <span className="gc-next-label">{editingRuleId ? 'Editando regra' : 'Resumo da revisão'}</span>
            <h2 key={selectedReviewPackId}>{reviewPackName ? <>Revisão de <em>{reviewPackName}</em></> : <>Escolha um pack <em>para começar.</em></>}</h2>
            <ul className="gc-assign-facts" role="list">
              <li><Users size={15} aria-hidden="true" />{reviewTargetLabel}</li>
              <li><CalendarClock size={15} aria-hidden="true" />{reviewDaysLabel} · {reviewTime || '--:--'}</li>
              <li><Layers size={15} aria-hidden="true" />{cardsPerRelease || '0'} por vez</li>
              {reviewExpiresOn && <li><Timer size={15} aria-hidden="true" />Até {formatDay(reviewExpiresOn)}</li>}
            </ul>
            <div className="gm-actions">
              <button type="submit" disabled={isPending || cardsLoading || cardsError} className="g-pill">
                {editingRuleId ? 'Salvar regra' : 'Ativar revisão'}<ArrowRight size={18} aria-hidden="true" />
              </button>
              {editingRuleId && <button type="button" onClick={resetScheduleForm} className="gm-link">Cancelar edição</button>}
            </div>
            <Sprout className="gc-next-leaf" strokeWidth={1} aria-hidden="true" />
          </div>
        </form>

        <div className="gc-tool-list">
          <div className="gc-tool-list-head"><h3>Regras criadas</h3><span className="gm-head-meta">{filteredScheduledReviews.length}</span></div>
          {filteredScheduledReviews.length === 0 ? (
            <div className="gm-empty gc-tool-empty">
              <CalendarClock size={18} aria-hidden="true" />
              <p>Nenhuma revisão programada ainda.<span>Ative a primeira acima e ela aparece aqui.</span></p>
            </div>
          ) : (
            <WorkspaceList pageSize={4} className="gm-rows">
              {filteredScheduledReviews.map(s => {
                const meta = parseScheduledReviewStatus(s.status)
                if (!meta) return null
                const days = weekdayOrder.filter(d => meta.weekdays.map(String).includes(d)).map(d => weekdayLabelMap[Number(d)])
                return (
                  <article key={s.id} className="gm-row gc-tool-row" data-state={editingRuleId === s.id ? 'current' : undefined}>
                    <span className="gm-row-index" aria-hidden="true"><CalendarClock size={16} strokeWidth={1.8} /></span>
                    <div className="gm-row-copy">
                      <span className="gm-row-title">{relatedOne(s.packs)?.name || 'Pack removido'}</span>
                      <span className="gm-row-meta"><span>{relatedOne(s.profiles)?.username || 'Todos os membros'}</span> · {days.length === 7 ? 'Todos os dias' : days.join(', ')} · {meta.time}</span>
                      <span className="gc-tool-tags"><span className="gc-tool-tag" data-on={meta.active || undefined}>{meta.active ? 'Ativa' : 'Pausada'}</span></span>
                    </div>
                    <div className="gc-tool-row-actions">
                      <button type="button" onClick={() => { startEditingRule(s); revealForm(ruleFormRef.current) }} className="gc-tool-icon" aria-label="Editar regra recorrente"><Pencil size={15} aria-hidden="true" /></button>
                      <button type="button" onClick={() => setPendingConfirm({ type: 'schedule', id: s.id })} className="gc-assign-icon-button" aria-label="Remover regra recorrente"><Trash2 size={15} aria-hidden="true" /></button>
                    </div>
                  </article>
                )
              })}
            </WorkspaceList>
          )}
        </div>
      </section>
        </AdminMotionSection></div>
</WorkspaceSections>

{pendingConfirm && (
        <ConfirmDialog
          surfaceClassName={styles.dialog}
          title={
            pendingConfirm.type === 'quest'
              ? 'Excluir missão'
              : pendingConfirm.type === 'group'
                ? 'Remover grupo'
                : pendingConfirm.type === 'template'
                  ? 'Remover template'
                  : 'Remover regra recorrente'
          }
          description={
            pendingConfirm.type === 'quest'
              ? 'Esta missão será removida dos alunos vinculados.'
              : pendingConfirm.type === 'group'
                ? 'Este grupo será removido e suas associações deixarão de existir.'
                : pendingConfirm.type === 'template'
                  ? 'Este template deixará de ficar disponível para novas atribuições.'
                  : 'Esta regra de revisão recorrente será removida.'
          }
          confirmLabel="Remover"
          onCancel={() => setPendingConfirm(null)}
          onConfirm={() => {
            if (pendingConfirm.type === 'quest') {
              void handleDeleteQuest(pendingConfirm.id)
              return
            }
            if (pendingConfirm.type === 'group') {
              void handleDeleteGroup(pendingConfirm.id)
              return
            }
            if (pendingConfirm.type === 'template') {
              void handleDeleteTemplate(pendingConfirm.id)
              return
            }
            void handleDeleteSchedule(pendingConfirm.id)
          }}
        />
      )}
    </div>
  )
}

function ClearAllAssignmentsButton({ isPending }: { isPending: boolean }) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [clearing, startClearing] = useTransition()

  const handleClear = () => {
    startClearing(async () => {
      const result = await deleteAllAssignments()
      if (result.success) {
        setConfirmOpen(false)
        window.location.reload()
      }
    })
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        disabled={isPending || clearing}
        className={`${dangerBtn} gap-2`}
      >
        <Trash2 size={15} aria-hidden="true" />
        {clearing ? 'Removendo…' : 'Limpar atribuições pendentes'}
      </button>
      {confirmOpen && (
        <ConfirmDialog
          surfaceClassName={styles.dialog}
          title="Limpar atribuições"
          description="Todas as atribuições pendentes serão removidas. As concluídas serão preservadas."
          confirmLabel="Remover"
          onCancel={() => setConfirmOpen(false)}
          onConfirm={handleClear}
        />
      )}
    </>
  )
}
