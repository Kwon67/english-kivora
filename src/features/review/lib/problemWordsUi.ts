export type ProblemWordSeverity = 'CRÍTICO' | 'MÉDIO' | 'LEVE'

export function getProblemWordSeverity(count: number): ProblemWordSeverity {
  if (count >= 3) return 'CRÍTICO'
  if (count === 2) return 'MÉDIO'
  return 'LEVE'
}
