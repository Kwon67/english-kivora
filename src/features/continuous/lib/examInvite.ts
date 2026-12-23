import { EXAM_MIN_SKILL_RATIO, EXAM_PASS_RATIO, getExamCooldownMinutes } from '@/features/curriculum/lib/curriculum'
import type { StudyDay, StudySkill } from '@/features/study/lib/studyQuality'
import { getAppDateString, shiftAppDate } from '@/lib/timezone'
import type { ExamInvite } from './types'

/** A mesma régua da prova, lida na prática das últimas duas semanas. */
export const READY_WINDOW_DAYS = 14
const READY_MIN_ANSWERS = 60
const READY_MIN_DAYS = 5
const READY_MIN_PER_SKILL = 10
const READY_SKILLS: StudySkill[] = ['reading', 'listening', 'writing']
/** Metade do nível: antes disso a prova cobraria o que ainda não foi visto. */
const READY_MIN_LESSONS = 0.5
/** Depois de não passar, uns dias sem falar no assunto. */
const QUIET_DAYS_AFTER_FAILING = 3

/**
 * Quando chamar pra prova: o nível inteiro feito, ou a prática mostrando que ela já passaria.
 * Só convida. Quem muda o nível é a prova, com a nota de sempre.
 */
export function resolveExamInvite(input: {
  level: string
  passed: boolean
  lessonsDone: number
  lessonsTotal: number
  days: StudyDay[]
  lastFailedAt: string | null
  now?: Date
}): ExamInvite | null {
  const now = input.now ?? new Date()
  const today = getAppDateString(now)
  if (input.passed || input.lessonsTotal === 0) return null
  if (getExamCooldownMinutes(input.lastFailedAt, now) > 0) return null
  if (input.lastFailedAt && getAppDateString(input.lastFailedAt) > shiftAppDate(today, -QUIET_DAYS_AFTER_FAILING)) return null
  if (input.lessonsDone >= input.lessonsTotal) return { level: input.level, reason: 'lessons-done' }
  if (input.lessonsDone < input.lessonsTotal * READY_MIN_LESSONS) return null

  const since = shiftAppDate(today, -(READY_WINDOW_DAYS - 1))
  const recent = input.days.filter((day) => day.date >= since && day.date <= today && day.correct + day.wrong > 0)
  const correct = recent.reduce((sum, day) => sum + day.correct, 0)
  const total = recent.reduce((sum, day) => sum + day.correct + day.wrong, 0)
  if (recent.length < READY_MIN_DAYS || total < READY_MIN_ANSWERS || correct / total < EXAM_PASS_RATIO) return null

  const ready = READY_SKILLS.every((skill) => {
    const signals = recent.flatMap((day) => day.skills.filter((item) => item.skill === skill))
    const answers = signals.reduce((sum, item) => sum + item.total, 0)
    return answers >= READY_MIN_PER_SKILL && signals.reduce((sum, item) => sum + item.correct, 0) / answers >= EXAM_MIN_SKILL_RATIO
  })
  return ready ? { level: input.level, reason: 'ready' } : null
}
