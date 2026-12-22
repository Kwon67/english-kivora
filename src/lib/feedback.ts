import { showAlmost, showBud, showRight, showSignature, showWrong } from '@/lib/cues/cues'
import { hushSounds, playHits, warmHits } from '@/lib/sound/player'
import { forgotHits, nearHits, recallHits, rightHits, signatureHits, songHits, tickHits, wrongHits } from '@/lib/sound/score'

/**
 * O que o app responde quando a pessoa responde: som, imagem e vibração, na mesma chamada para saírem no mesmo instante.
 *
 * O acerto anda por uma melodia, uma nota por acerto (score.ts). `position` é a nota em que ela está; a lição a acerta
 * pelo placar, e assim a música continua de onde parou depois de sair e voltar.
 */
let position = 0
let streak = 0

/** Vibra onde o aparelho deixa. O Safari do iPhone não deixa. */
export function triggerHapticFeedback(pattern: number | number[] = 10) {
  if (typeof navigator === 'undefined' || !navigator.vibrate) return
  try { navigator.vibrate(pattern) } catch { /* Enfeite: sem ele, nada muda. */ }
}

type Target = Element | null | undefined
type Place = Parameters<typeof showRight>[2]

export const feedback = {
  /** Põe a melodia no acerto número `at`, e já deixa as próximas notas calculadas. */
  tune(at: number) {
    position = at
    if (at === 0) streak = 0
    warmHits([...rightHits(at, streak), ...wrongHits(), ...songHits(Array.from({ length: at + 1 }, (_, note) => ({ note })))])
  },

  success(target?: Target, place?: Place) {
    triggerHapticFeedback([12, 60, 22])
    playHits(rightHits(position, streak))
    if (target) showRight(target, streak, place)
    position += 1
    streak += 1
  },

  /** Quase: contou como erro, mas faltou pouco, e soa como falta pouco. */
  almost(target?: Target, place?: Place) {
    streak = 0
    triggerHapticFeedback([12, 60, 12])
    playHits(nearHits())
    if (target) showAlmost(target, place)
  },

  error(target?: Target, place?: Place & { answer?: Target; next?: Target }) {
    streak = 0
    triggerHapticFeedback(18)
    playHits(wrongHits())
    if (target) showWrong(target, place)
  },

  click() {
    triggerHapticFeedback(6)
    playHits(tickHits())
  },

  /** A nota que a pessoa dá a si mesma na Revisão: uma batida só, e a próxima frase já está na tela. */
  recall(ok: boolean, sure = ok, target?: Target) {
    triggerHapticFeedback(ok ? 12 : 18)
    if (!ok) { playHits(forgotHits()); return }
    playHits(recallHits(position, sure))
    if (target && sure) showBud(target, { inset: 2, size: 0.72, hold: 0.7 })
    position += 1
  },

  /** Blitz: a sequência sobe pela melodia. */
  streak(combo = 1) {
    triggerHapticFeedback(14)
    playHits(rightHits(combo - 1, combo - 1))
  },

  /** Terminou alguma coisa. `target` é a palavra marcada do título. */
  finale(target?: Target, place?: Place) {
    triggerHapticFeedback([14, 90, 14, 260, 30])
    playHits(signatureHits())
    if (target) showSignature(target, place)
  },

  /** O microfone vai abrir. */
  hush: hushSounds,
}
