'use client'

import { WorkspaceList } from '@/components/ui/WorkspacePagination'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Search } from 'lucide-react'
import DeleteMemberButton from '../dashboard/DeleteMemberButton'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import { adminWhen } from '@/features/admin/lib/adminWhen'
import {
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

  return (
    <section id="diretorio" aria-labelledby="directory-title" className="ka-anchor">
      <h2 id="directory-title" className="k-title k-title--sm">Todos <em>os membros.</em></h2>
      <p className="k-line" aria-live="polite">{filteredMembers.length === members.length
        ? `${members.length} ${members.length === 1 ? 'pessoa' : 'pessoas'}, em ordem alfabética.`
        : `${filteredMembers.length} de ${members.length} ${members.length === 1 ? 'pessoa' : 'pessoas'}.`}</p>

      <div className="ka-toolbar">
        <label className="ka-search">
          <Search size={18} strokeWidth={1.75} aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Buscar membros por nome ou email mascarado"
            placeholder="Buscar nome ou e-mail"
            type="search"
          />
        </label>
        <div className="ka-quick" role="group" aria-label="Filtrar por perfil">
          {roleFilters.map((filter) => (
            <button key={filter.value} type="button" onClick={() => setRoleFilter(filter.value)} aria-pressed={roleFilter === filter.value}>
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {filteredMembers.length > 0 ? (
        <WorkspaceList key={`${query}-${roleFilter}`} pageSize={8} as="ol" className="gm-rows gm-rows--paper ka-list">
          {filteredMembers.map(member => {
            const recent = isRecentlyActive(member.last_seen_at)
            const days = member.currentStreak === 1 ? 'dia' : 'dias'
            return (
              <li key={member.id} className="gm-row gm-row--plain">
                <span className="gm-row-copy">
                  <Link
                    href={`/admin/members/${member.id}`}
                    transitionTypes={navForwardTransitionTypes}
                    className="gm-row-cover gm-row-title"
                    aria-label={`Ver perfil e histórico de ${member.username}`}
                  >
                    {member.username}
                    {recent ? <span className="ka-presence" title="Ativo nos últimos 7 dias"><span className="sr-only"> · ativo recentemente</span></span> : null}
                  </Link>
                  <span className="gm-row-meta">{member.role === 'admin' ? 'Admin' : 'Aluno'} · {member.last_seen_at ? `visto ${adminWhen(member.last_seen_at)}` : 'ainda não entrou'}</span>
                  <span className="gm-row-meta ka-mail">{member.emailMasked || 'e-mail não informado'}</span>
                </span>
                <span className="gm-row-end">
                  <span className="ka-figure" title={`Recorde: ${member.longestStreak} ${member.longestStreak === 1 ? 'dia' : 'dias'}`}>
                    {member.currentStreak}<small> {days}</small>
                  </span>
                  {member.role !== 'admin'
                    ? <DeleteMemberButton userId={member.id} username={member.username || ''} iconOnly />
                    : <span className="ka-icon-space" aria-hidden="true" />}
                </span>
              </li>
            )
          })}
        </WorkspaceList>
      ) : (
        <div className="gm-empty">
          <h3 className="gm-h2">Ninguém <em>por aqui.</em></h3>
          <p className="gm-note" aria-live="polite">Tente outro nome ou volte o filtro para Todos.</p>
        </div>
      )}
    </section>
  )
}
