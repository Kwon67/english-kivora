import { formatMinutesEstimate, MINUTES_PER_DAY, scheduleReview } from '@/features/review/lib/learningSteps'
import { REVIEW_GRADE } from '@/features/review/lib/reviewGrades'

/**
 * The review clock's truth. Every number the figure shows comes from the app's own scheduler:
 * a key press is `scheduleReview` on the same state shape the server keeps for a card.
 */

export type ClockCard = {
  learningStep: number | null
  intervalDays: number
  easeFactor: number
  repetitions: number
  /** Minutes until this card comes back, from the last answer. 0 for a card never answered. */
  dueMinutes: number
}

export const GRADES = [
  { grade: REVIEW_GRADE.AGAIN, label: 'De novo', pips: 1 },
  { grade: REVIEW_GRADE.HARD, label: 'Difícil', pips: 2 },
  { grade: REVIEW_GRADE.GOOD, label: 'Lembrei', pips: 3 },
  { grade: REVIEW_GRADE.EASY, label: 'Fácil', pips: 4 },
] as const

export const WORDS = ['seat', 'check', 'nearest', 'on my way'] as const

/** Font size that fits a word on the card face (about 38 units wide, serif italic). */
export const wordSize = (word: string) => Math.min(10.5, 38 / (0.5 * Math.max(1, word.length)))

export const freshCard = (): ClockCard => ({ learningStep: 0, intervalDays: 0, easeFactor: 2.5, repetitions: 0, dueMinutes: 0 })

/** One answer, exactly as the review screen resolves it (same ladder, same SM-2, same graduation rule). */
export function answer(card: ClockCard, grade: number): ClockCard {
  const next = scheduleReview(grade, {
    learningStep: card.learningStep,
    intervalDays: card.intervalDays,
    easeFactor: card.easeFactor,
    repetitions: card.repetitions,
    hasGraduated: card.repetitions > 0,
  })
  return {
    learningStep: next.learningStep,
    intervalDays: next.intervalDays,
    easeFactor: next.easeFactor,
    repetitions: next.repetitions,
    dueMinutes: next.learningStep === null ? next.intervalDays * MINUTES_PER_DAY : next.intervalMinutes,
  }
}

export const previewMinutes = (card: ClockCard, grade: number) => answer(card, grade).dueMinutes

export const formatWait = (minutes: number) => formatMinutesEstimate(minutes)

/** The dial is logarithmic, one minute at the zero mark to a year at the stop: the scheduler's whole range. */
export const DIAL_MIN = 1
export const DIAL_MAX = 365 * MINUTES_PER_DAY
const DECADES = Math.log10(DIAL_MAX / DIAL_MIN)

/** Share of the dial's sweep (0 at one minute, 1 at a year) for a wait in minutes. */
export const dialShare = (minutes: number) => Math.min(1, Math.max(0, Math.log10(Math.max(minutes, DIAL_MIN) / DIAL_MIN) / DECADES))

/** Sweep of the dial in radians, centred on the face's twelve o'clock. */
export const DIAL_SPAN = (290 * Math.PI) / 180
export const dialAngle = (share: number) => -DIAL_SPAN / 2 + share * DIAL_SPAN

/** Named marks on the dial: the waits a learner actually sees on the buttons. */
export const DIAL_MARKS = [
  { minutes: 1, label: '1 min' },
  { minutes: 10, label: '10 min' },
  { minutes: 60, label: '1 hora' },
  { minutes: MINUTES_PER_DAY, label: '1 dia' },
  { minutes: 7 * MINUTES_PER_DAY, label: '1 semana' },
  { minutes: 30 * MINUTES_PER_DAY, label: '1 mês' },
  { minutes: 365 * MINUTES_PER_DAY, label: '1 ano' },
] as const

/** Ease gauge range: SM-2's floor to a little past where a run of Fácil takes a card. */
export const EASE_MIN = 1.3
export const EASE_MAX = 3.3
export const EASE_SPAN = (240 * Math.PI) / 180
export const easeAngle = (ease: number) => -EASE_SPAN / 2 + ((Math.min(EASE_MAX, Math.max(EASE_MIN, ease)) - EASE_MIN) / (EASE_MAX - EASE_MIN)) * EASE_SPAN

/** The idle tour: one word learned, lapsed and recovered, then the next word. */
export const TOUR = [REVIEW_GRADE.GOOD, REVIEW_GRADE.GOOD, REVIEW_GRADE.GOOD, REVIEW_GRADE.EASY, REVIEW_GRADE.AGAIN, REVIEW_GRADE.GOOD, REVIEW_GRADE.GOOD]

/** Pegs on the counter: successful reviews in a row, as SM-2 counts them. */
export const PEGS = 8
