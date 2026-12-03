import { createHash } from 'node:crypto'

// Have I Been Pwned "Pwned Passwords" range API (k-anonymity): only the first
// 5 hex characters of the SHA-1 hash leave the server. The full password and
// the full hash never do. https://haveibeenpwned.com/API/v3#PwnedPasswords
const RANGE_URL = 'https://api.pwnedpasswords.com/range/'
const TIMEOUT_MS = 3000

export const PWNED_PASSWORD_MESSAGE =
  'Essa senha já apareceu em vazamentos de dados conhecidos. Escolha uma senha diferente.'

/**
 * Returns true when the password appears in a known breach, false when it
 * doesn't and null when the check could not run. Callers fail open on null so
 * an outage of the external API never blocks signup or password recovery.
 */
export async function isPasswordPwned(password: string): Promise<boolean | null> {
  const hash = createHash('sha1').update(password, 'utf8').digest('hex').toUpperCase()
  const prefix = hash.slice(0, 5)
  const suffix = hash.slice(5)

  try {
    const response = await fetch(RANGE_URL + prefix, {
      // Padding hides the real size of the response from network observers.
      headers: { 'Add-Padding': 'true', 'User-Agent': 'kivora-english-password-check' },
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) return null
    const body = await response.text()
    for (const line of body.split('\n')) {
      const [candidate, count] = line.trim().split(':')
      // Padding rows carry a count of 0 and are not real breaches.
      if (candidate === suffix) return Number(count) > 0
    }
    return false
  } catch {
    return null
  }
}
