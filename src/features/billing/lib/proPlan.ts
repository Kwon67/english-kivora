/** The one paid plan. Shown on the landing, the Pro page and settings, and checked on every payment. */
export const PRO_PLAN = {
  name: 'Kivora Pro',
  /** Monthly price in centavos. Payments for less than this never unlock Pro. */
  priceCents: 2990,
  priceLabel: 'R$ 29,90',
  periodLabel: 'por mês',
  cycle: 'MONTHLY',
  /** Our identifier for the product in Abacate Pay. A new price needs a new id. */
  productExternalId: 'kivora-pro-mensal-2990',
} as const

export const PRO_FEATURES = [
  { title: 'Tutor de IA', text: 'Conversas por voz ou texto em situações reais, com dicas a cada turno.' },
  { title: 'Blitz com IA', text: 'Rodadas com frases inéditas no seu nível, que você pode salvar como pack.' },
] as const

export const FREE_FEATURES = [
  'Flashcards e revisão espaçada',
  'Trilhas do A1 ao C2',
  'Blitz padrão e ranking semanal',
  'Dicionário e progresso',
] as const
