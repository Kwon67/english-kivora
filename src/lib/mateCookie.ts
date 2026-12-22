import { isKivoraCharacterId, type KivoraCharacterId } from '@/features/profile/characters/characters'

/**
 * Which character waits with the learner. A loading screen is painted before anything about the account is known, so
 * the last one seen on this device is kept in a small cookie: only the character's id, nothing about the person.
 */
export const MATE_COOKIE = 'kivora-mate'
export const DEFAULT_MATE: KivoraCharacterId = 'panda'

export function readMate(value: string | null | undefined): KivoraCharacterId {
  return isKivoraCharacterId(value) ? value : DEFAULT_MATE
}

/** The same answer in the browser, from `document.cookie`. */
export function mateFromCookies(cookies: string): KivoraCharacterId {
  const pair = cookies.split('; ').find((entry) => entry.startsWith(`${MATE_COOKIE}=`))
  return readMate(pair?.slice(MATE_COOKIE.length + 1))
}
