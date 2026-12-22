'use client'

import { WorkspaceList } from '@/components/ui/WorkspacePagination'
import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Trash2 } from 'lucide-react'
import TopicMark from '@/components/ui/TopicMark'
import { topicIcon } from '@/lib/topicIcon'
import { clearFocusAreaAction } from '@/app/actions'
import { parseAssignmentStatus } from '@/features/game/lib/assignmentStatus'
import SessionErrorsViewer, { type SessionErrorLog } from '@/features/game/components/SessionErrorsViewer'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { formatAppDate } from '@/lib/timezone'
import { notify } from '@/lib/toast'

export type HistoryFocusSession = {
  id: string
  completed_at: string
  correct_answers: number
  wrong_answers: number
  max_streak: number
  assignments: {
    status: string
    game_mode: string
    packs: { name: string } | null
    badges: { name: string; icon_name: string } | null
  } | null
  session_errors: SessionErrorLog[]
}

type HistoryFocusAreaSectionProps = {
  sessions: HistoryFocusSession[]
  filterDate?: string
}

export default function HistoryFocusAreaSection({ sessions, filterDate }: HistoryFocusAreaSectionProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showConfirm, setShowConfirm] = useState(false)
  const [localSessions, setLocalSessions] = useState(sessions)

  useEffect(() => {
    setLocalSessions(sessions)
  }, [sessions])

  const totalErrors = useMemo(
    () => localSessions.reduce((sum, session) => sum + (session.session_errors?.length ?? 0), 0),
    [localSessions]
  )

  function handleClearFocusArea() {
    setShowConfirm(false)

    startTransition(async () => {
      const result = await clearFocusAreaAction()

      if (!result.success) {
        notify.error(result.error || 'Não foi possível limpar a área de foco.')
        return
      }

      setLocalSessions((current) =>
        current.map((session) => ({
          ...session,
          session_errors: [],
        }))
      )
      notify.success('Área de foco limpa com sucesso.')
      router.refresh()
    })
  }

  return (
    <>
      <section className="gm-focus" aria-labelledby="history-sessions-title">
        <div className="gm-section-head">
          <h2 id="history-sessions-title">Sessões recentes</h2>
          {totalErrors > 0 && (
            <button type="button" onClick={() => setShowConfirm(true)} disabled={isPending} className="gm-link gm-link--danger">
              {isPending ? <Loader2 size={14} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Trash2 size={14} aria-hidden="true" />}
              Limpar área de foco
            </button>
          )}
        </div>
        {totalErrors > 0 && <p className="gm-note">{totalErrors} {totalErrors === 1 ? 'erro registrado' : 'erros registrados'}.</p>}

        {localSessions.length > 0 ? (
          <WorkspaceList as="ol" pageSize={5} className="gm-rows gm-rows--paper gm-sessions">
            {localSessions.map(session => {
              const total = session.correct_answers + session.wrong_answers
              const pct = total > 0 ? Math.round((session.correct_answers / total) * 100) : 0
              const statusMeta = parseAssignmentStatus(session.assignments?.status)

              return (
                <li key={session.id} className="gm-session-row">
                  <div className="gm-row gm-row--static">
                    <TopicMark icon={topicIcon(session.assignments?.packs?.name)} />
                    <span className="gm-row-copy">
                      <span className="gm-row-title">
                        {session.assignments?.packs?.name || 'Sessão'}
                        {session.assignments?.badges && <span className="gm-badge-mark" title={session.assignments.badges.name}>· {session.assignments.badges.name}</span>}
                      </span>
                      <span className="gm-row-meta">
                        {formatAppDate(session.completed_at, { day: '2-digit', month: '2-digit', year: 'numeric' })}
                        {' · '}
                        {statusMeta.baseStatus === 'incomplete'
                          ? 'Abandonada'
                          : statusMeta.completedWithinTime === false
                            ? 'Fora do tempo'
                            : 'Concluída'}
                        {' · '}{session.correct_answers} {session.correct_answers === 1 ? 'acerto' : 'acertos'} · {session.wrong_answers} {session.wrong_answers === 1 ? 'erro' : 'erros'}
                      </span>
                    </span>
                    <span className="gm-row-score">{pct}<small>%</small></span>
                  </div>

                  {session.session_errors && session.session_errors.length > 0 && (
                    <div className="gm-session-errors">
                      <SessionErrorsViewer errors={session.session_errors} defaultOpen={false} />
                    </div>
                  )}
                </li>
              )
            })}
          </WorkspaceList>
        ) : (
          <div className="gm-empty">
            <h3 className="gm-h2">{filterDate ? <>Nenhuma sessão <em>neste dia.</em></> : <>Histórico <em>vazio.</em></>}</h3>
            <p className="gm-note">{filterDate ? 'Nenhuma sessão registrada neste dia.' : 'Jogue uma lição para começar a formar seu histórico.'}</p>
          </div>
        )}
      </section>

      {showConfirm && (
        <ConfirmDialog
          title="Limpar área de foco?"
          description="Todos os erros detalhados das suas sessões serão removidos. As estatísticas gerais do histórico permanecem, mas a lista de falhas deixa de aparecer aqui e em Palavras Problemáticas."
          confirmLabel="Limpar"
          cancelLabel="Cancelar"
          variant="danger"
          onConfirm={handleClearFocusArea}
          onCancel={() => setShowConfirm(false)}
        />
      )}
    </>
  )
}
