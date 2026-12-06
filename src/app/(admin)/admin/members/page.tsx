import { ArrowUpRight } from 'lucide-react'
import AddMemberModal from '../dashboard/AddMemberModal'
import MembersHeader from './MembersHeader'
import MembersTable, { type MemberDirectoryRow } from './MembersTable'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import { formatAppDateTime, getAppDateString, shiftAppDate } from '@/lib/timezone'
import Link from 'next/link'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import { redirect } from 'next/navigation'

const MEMBER_DIRECTORY_SELECT =
  'id, username, email, role, created_at, last_seen_at' as const

type MemberProfileRow = {
  id: string
  username: string
  email: string
  role: string
  created_at: string
  last_seen_at: string | null
}

function maskEmailForDirectory(email: string) {
  const [localPart, domain] = email.split('@')
  if (!localPart || !domain) return email
  const visible = localPart.slice(0, Math.min(2, localPart.length))
  return `${visible}${'*'.repeat(Math.max(localPart.length - visible.length, 2))}@${domain}`
}

export const dynamic = 'force-dynamic'
export const revalidate = 0


function isRecentlyActive(lastSeenAt: string | null) {
  if (!lastSeenAt) return false
  const threshold = shiftAppDate(getAppDateString(), -7)
  return getAppDateString(new Date(lastSeenAt)) >= threshold
}

export default async function MembersPage() {
  const sessionClient = await createClient()
  const {
    data: { user },
  } = await sessionClient.auth.getUser()
  if (!user) redirect('/login')

  const { data: adminProfile } = await sessionClient
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (adminProfile?.role !== 'admin') redirect('/home')

  const supabase = createAdminClient() ?? sessionClient

  const [membersResult, streaksResult] = await Promise.all([
    supabase.from('profiles').select(MEMBER_DIRECTORY_SELECT).order('username'),
    supabase.from('user_streaks').select('user_id, current_streak, longest_streak'),
  ])

  if (membersResult.error) {
    console.error('Members page query failed', membersResult.error)
    throw new Error('Falha ao carregar os membros do ambiente.')
  }

  const members = (membersResult.data ?? []) as MemberProfileRow[]
  const streakByUser = new Map(
    (streaksResult.data ?? []).map((row) => [
      row.user_id,
      {
        current: row.current_streak ?? 0,
        longest: row.longest_streak ?? 0,
      },
    ])
  )

  const directoryRows: MemberDirectoryRow[] = members.map((member) => {
    const streak = streakByUser.get(member.id)
    return {
      id: member.id,
      username: member.username,
      emailMasked: maskEmailForDirectory(member.email || ''),
      role: member.role,
      created_at: member.created_at,
      last_seen_at: member.last_seen_at,
      currentStreak: streak?.current ?? 0,
      longestStreak: streak?.longest ?? 0,
    }
  })

  const totalMembers = members.length
  const adminCount = members.filter((member) => member.role === 'admin').length
  const studentCount = totalMembers - adminCount
  const activeRecently = members.filter((member) => isRecentlyActive(member.last_seen_at)).length
  const withStreak = directoryRows.filter((member) => member.longestStreak > 0).length

  const newestMembers = [...members]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 3)

  return (
    <div className="gm gm--wide gm-admin gm-admin-members" data-granola="admin">
      <MembersHeader totalMembers={totalMembers} action={<AddMemberModal triggerClassName="g-pill" />} />

      <dl className="gm-stats gm-admin-stats" aria-label="Resumo dos membros">
        <div><dt>Total</dt><dd>{totalMembers}</dd></div>
        <div><dt>Alunos</dt><dd>{studentCount}</dd></div>
        <div><dt>Admins</dt><dd>{adminCount}</dd></div>
        <div><dt>Ativos em 7 dias</dt><dd>{activeRecently}</dd></div>
        <div><dt>Com sequência</dt><dd>{withStreak}</dd></div>
        <div><dt>Presença</dt><dd>{totalMembers > 0 ? <>{Math.round((activeRecently / totalMembers) * 100)}<small>%</small></> : '—'}</dd></div>
      </dl>

      <MembersTable members={directoryRows} />

      {newestMembers.length > 0 ? (
        <section aria-labelledby="newest-title">
          <div className="gm-section-head">
            <h2 id="newest-title" className="gm-h2">Chegaram <em>agora.</em></h2>
            <span className="gm-head-meta">Últimos cadastros</span>
          </div>
          <ol className="gm-rows">
            {newestMembers.map((member, index) => (
              <li key={member.id}>
                <Link href={`/admin/members/${member.id}`} transitionTypes={navForwardTransitionTypes} className="gm-row">
                  <span className="gm-row-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                  <span className="gm-row-copy">
                    <span className="gm-row-title">{member.username}</span>
                    <span className="gm-row-meta">
                      {member.role === 'admin' ? 'Admin' : 'Aluno'} · desde {formatAppDateTime(member.created_at, { day: '2-digit', month: 'short', year: 'numeric' })}
                    </span>
                  </span>
                  <ArrowUpRight size={18} className="gm-row-arrow" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  )
}
