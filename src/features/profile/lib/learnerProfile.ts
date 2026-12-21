import { isKivoraCharacterId, KIVORA_CHARACTERS, type KivoraCharacterId } from '@/features/profile/characters/characters'

/**
 * A learner's own profile: a first name and one of Kivora's characters. Nobody else sees it.
 *
 * It lives under one key of the auth user's metadata, which only that user's session can read, and not in
 * `profiles`: `get_weekly_leaderboard` hands `profiles.avatar_url` to every signed-in member. Signing in with
 * Google again merges Google's own keys (name, picture) and leaves this one alone.
 */
export const PROFILE_METADATA_KEY = 'kivora_profile'
export const PROFILE_NAME_MAX = 24

export type LearnerProfile = { name: string | null; character: KivoraCharacterId | null }

type Metadata = Record<string, unknown> | null | undefined

const NAME_PATTERN = /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .'’-]*$/u

/** Null when the text can't be a name. */
export function normalizeProfileName(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const name = value.normalize('NFC').replace(/\s+/g, ' ').trim()
  return name.length > 0 && [...name].length <= PROFILE_NAME_MAX && NAME_PATTERN.test(name) ? name : null
}

/** The metadata is writable by its owner, so nothing in it is trusted without a check. */
export function readLearnerProfile(metadata: Metadata): LearnerProfile {
  const stored = metadata?.[PROFILE_METADATA_KEY]
  const record = stored && typeof stored === 'object' ? (stored as Record<string, unknown>) : {}
  return {
    name: normalizeProfileName(record.name),
    character: isKivoraCharacterId(record.character) ? record.character : null,
  }
}

/** What the name field starts with: the saved name, then Google's first name, then a username the learner typed. */
export function suggestProfileName(metadata: Metadata, username?: string | null): string {
  const saved = readLearnerProfile(metadata).name
  if (saved) return saved
  for (const key of ['given_name', 'full_name', 'name']) {
    const value = metadata?.[key]
    const first = typeof value === 'string' ? normalizeProfileName(value.trim().split(/\s+/)[0]) : null
    if (first) return first
  }
  return username && !username.startsWith('membro') ? normalizeProfileName(username) ?? '' : ''
}

/** A steady starting character per learner, so the picker never opens empty. */
export function suggestCharacter(userId: string): KivoraCharacterId {
  let sum = 0
  for (const letter of userId) sum = (sum + letter.charCodeAt(0)) % KIVORA_CHARACTERS.length
  return KIVORA_CHARACTERS[sum].id
}
