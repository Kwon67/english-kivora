import { isAssignmentCompleted, isExtraAssignment } from '@/features/game/lib/assignmentStatus'
import { isAssignmentInDailyPlan } from '@/features/study/lib/routineAssignments'
import { shiftAppDate } from '@/lib/timezone'

type Row = { pack_id: string; status: string; assigned_date: string; assigned_by?: string | null; packs?: { name: string } | null }

const REMEMBER_DAYS = 7

const isAheadDone = (row: Row) => isExtraAssignment(row.status) && isAssignmentCompleted(row.status)
const names = (rows: Row[]) => rows.map((row) => row.packs?.name.replace(/^Seu inglês\s*[·:-]\s*/i, '').trim()).filter((name): name is string => Boolean(name))

function listed(items: string[]) {
  const quoted = items.map((item) => `“${item}”`)
  return quoted.length < 2 ? quoted[0] ?? '' : `${quoted.slice(0, -1).join(', ')} e ${quoted[quoted.length - 1]}`
}

/** As lições que a pessoa já adiantou hoje. */
export function aheadToday<T extends Row>(rows: T[], today: string): T[] {
  return rows.filter((row) => row.assigned_date === today && isAheadDone(row))
}

/**
 * O modo contínuo abre quando as lições de hoje acabaram. As frases da Revisão não seguram ninguém: elas entram
 * misturadas nas rodadas.
 */
export function isContinuousOpen(rows: Row[], today: string): boolean {
  const plan = rows.filter((row) => isAssignmentInDailyPlan(row, today))
  if (plan.some((row) => !isAssignmentCompleted(row.status))) return false
  return rows.some((row) => isAssignmentCompleted(row.status))
}

/** Uma linha pra ninguém achar que se perdeu: o que foi adiantado e que não volta como lição. */
export function describeAhead(rows: Row[], today: string): string | null {
  const now = names(aheadToday(rows, today))
  if (now.length > 0) {
    return now.length === 1
      ? `Hoje você já adiantou ${listed(now)}. Ela conta como feita na trilha.`
      : `Hoje você já adiantou ${listed(now)}. Elas contam como feitas na trilha.`
  }
  const before = rows.filter((row) => isAheadDone(row) && row.assigned_date < today && row.assigned_date >= shiftAppDate(today, -REMEMBER_DAYS))
  if (before.length === 0) return null
  const last = before.reduce((latest, row) => (row.assigned_date > latest ? row.assigned_date : latest), '')
  // Quem já fez outra lição do plano depois disso não precisa mais do lembrete.
  if (rows.some((row) => !isExtraAssignment(row.status) && isAssignmentCompleted(row.status) && row.assigned_date > last)) return null
  const done = names(before.filter((row) => row.assigned_date === last))
  if (done.length === 0) return null
  const when = last === shiftAppDate(today, -1) ? 'Ontem' : 'Da última vez'
  return done.length === 1
    ? `${when} você adiantou ${listed(done)}. Ela já está feita, e a trilha segue da próxima.`
    : `${when} você adiantou ${listed(done)}. Elas já estão feitas, e a trilha segue da próxima.`
}
