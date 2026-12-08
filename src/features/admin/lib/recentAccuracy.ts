type ScoredSession = {
  user_id: string | null
  correct_answers: number
  wrong_answers: number
  max_streak: number
}

export type MemberRecentAccuracy = {
  correct: number
  wrong: number
  bestStreak: number
}

/**
 * Soma acertos, erros e melhor sequência por membro a partir das mesmas sessões que alimentam o
 * "Acertos em 30 dias" do painel, para que o destaque por aluno feche com o total do topo.
 */
export function summarizeRecentAccuracy(sessions: ScoredSession[]) {
  const byMember = new Map<string, MemberRecentAccuracy>()
  let correct = 0
  for (const session of sessions) {
    correct += session.correct_answers
    if (!session.user_id) continue
    const current = byMember.get(session.user_id) ?? { correct: 0, wrong: 0, bestStreak: 0 }
    current.correct += session.correct_answers
    current.wrong += session.wrong_answers
    current.bestStreak = Math.max(current.bestStreak, session.max_streak)
    byMember.set(session.user_id, current)
  }
  return { correct, byMember }
}
