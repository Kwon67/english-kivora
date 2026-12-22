import type { CSSProperties } from 'react'

/**
 * Os instantes da Revisão, em milissegundos depois do toque, num lugar só. O CSS (review-session.css) lê daqui pelas
 * variáveis abaixo; quem quiser ligar um som a um deles usa o mesmo número.
 */
export const REVIEW_MOMENTS = {
  /** Mostrar resposta: o botão sobe e vira a folha da resposta, as palavras vêm junto e os quatro botões saem de onde ele estava. */
  reveal: { answer: 0, answerLands: 300, grades: [70, 110, 150, 190], settled: 640 },
  /** Uma nota: o botão responde, o cartão sai e o de baixo da pilha sobe. */
  rate: { pressed: 0, leaves: 50, nextRises: 40, settled: 460 },
} as const

const { reveal, rate } = REVIEW_MOMENTS

export const reviewMomentVars = {
  ...Object.fromEntries(reveal.grades.map((at, index) => [`--rv-grade-${index}`, `${at}ms`])),
  '--rv-leaves': `${rate.leaves}ms`,
  '--rv-rises': `${rate.nextRises}ms`,
} as CSSProperties
