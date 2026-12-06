'use client'


import { WorkspaceList } from '@/components/ui/WorkspacePagination'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Search } from 'lucide-react'
import DeleteMemberButton from '../dashboard/DeleteMemberButton'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import {
  formatAppDateTime,
  getAppDateString,
  shiftAppDate,
} from '@/lib/timezone'

/** Minimal admin directory row — no full Profile; email only masked for display. */
export type MemberDirectoryRow = {
  id: string
  username: string
  /** Masked for list UI; full email lives only on the member detail page. */
  emailMasked: string
  role: string
  created_at: string
  last_seen_at: string | null
  currentStreak: number
  longestStreak: number
}

function isRecentlyActive(lastSeenAt: string | null) {
  if (!lastSeenAt) return false
  const threshold = shiftAppDate(getAppDateString(), -7)
  return getAppDateString(new Date(lastSeenAt)) >= threshold
}

const roleFilters = [
  { value: 'all', label: 'Todos' },
  { value: 'admin', label: 'Admins' },
  { value: 'member', label: 'Alunos' },
] as const

export default function MembersTable({
  members,
}: {
  members: MemberDirectoryRow[]
}) {
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] =
    useState<(typeof roleFilters)[number]['value']>('all')

  const filteredMembers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    return members.filter((member) => {
      const matchesQuery =
        !normalizedQuery ||
        member.username?.toLowerCase().includes(normalizedQuery) ||
        member.emailMasked?.toLowerCase().includes(normalizedQuery)
      const matchesRole = roleFilter === 'all' || member.role === roleFilter

      return matchesQuery && matchesRole
    })
  }, [members, query, roleFilter])

  const formatSeen = (value: string | null) =>
    value
      ? `último acesso ${formatAppDateTime(value, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}`
      : 'ainda não acessou'

  return (
    <section id="diretorio" aria-labelledby="directory-title" className="scroll-mt-4">
      <div className="gm-section-head">
        <h2 id="directory-title" className="gm-h2">Diretório</h2>
        <span className="gm-head-meta" aria-live="polite">{filteredMembers.length} de {members.length}</span>
      </div>

      <div className="gm-admin-search">
        <label className="gm-admin-search-field">
          <Search size={17} aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Buscar membros por nome ou email mascarado"
            placeholder="Buscar nome ou e-mail"
            type="search"
            className="gm-field"
          />
        </label>
        <div className="gm-filter-chips" role="group" aria-label="Filtrar por perfil">
          {roleFilters.map((filter) => (
            <button key={filter.value} type="button" onClick={() => setRoleFilter(filter.value)} aria-pressed={roleFilter === filter.value}>
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {filteredMembers.length > 0 ? (
        <WorkspaceList key={`${query}-${roleFilter}`} pageSize={6} as="ol" className="gm-rows gm-admin-rows">
          {filteredMembers.map((member, index) => {
            const recent = isRecentlyActive(member.last_seen_at)
            return (
              <li key={member.id} className="gm-row">
                <span className="gm-row-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <span className="gm-row-copy">
                  <Link
                    href={`/admin/members/${member.id}`}
                    transitionTypes={navForwardTransitionTypes}
                    className="gm-row-cover gm-row-title"
                    aria-label={`Ver perfil e histórico de ${member.username}`}
                  >
                    {member.username}
                    {recent ? <span className="gm-admin-presence" title="Ativo nos últimos 7 dias"><span className="sr-only"> · ativo recentemente</span></span> : null}
                  </Link>
                  <span className="gm-row-meta">
                    {member.role === 'admin' ? 'Admin' : 'Aluno'} · {member.emailMasked || 'e-mail não informado'} · {formatSeen(member.last_seen_at)}
                  </span>
                </span>
                <span className="gm-row-end gm-row-end--stack">
                  <span className="gm-admin-streak" title={`Recorde: ${member.longestStreak} ${member.longestStreak === 1 ? 'dia' : 'dias'}`}>
                    <strong>{member.currentStreak}</strong> {member.currentStreak === 1 ? 'dia' : 'dias'}
                  </span>
                  {member.role !== 'admin' ? (
                    <DeleteMemberButton userId={member.id} username={member.username || ''} buttonClassName="gm-link gm-link--danger gm-admin-remove" />
                  ) : null}
                </span>
              </li>
            )
          })}
        </WorkspaceList>
      ) : (
        <div className="gm-empty">
          <h3 className="gm-h2">Nenhum membro <em>encontrado.</em></h3>
          <p className="gm-note" aria-live="polite">Ajuste a busca ou os filtros para ver outros resultados.</p>
        </div>
      )}
    </section>
  )
}
