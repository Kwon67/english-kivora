import 'server-only'

import { supabaseAnonKey, supabaseUrl } from '@/lib/supabase/config'

/** Where the learner was headed before leaving for Google. Read once by /auth/callback. */
export const GOOGLE_NEXT_COOKIE = 'kivora-google-next'

/**
 * Supabase publishes which providers are switched on. Asking it means the button goes live as soon as the Google
 * credentials are saved in the dashboard, with no variable to set and no new deploy.
 */
export async function isGoogleAuthEnabled(revalidate: number): Promise<boolean> {
  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: supabaseAnonKey },
      signal: AbortSignal.timeout(2500),
      next: { revalidate },
    })
    if (!response.ok) return false
    const settings = await response.json()
    return settings?.external?.google === true
  } catch {
    return false
  }
}

/**
 * Visitors in production only see the button when it works. Previews always show it, so the screen can be reviewed
 * before the provider is switched on; there, a click explains that Google is still being set up.
 */
export async function shouldShowGoogleButton() {
  return process.env.VERCEL_ENV !== 'production' || await isGoogleAuthEnabled(60)
}
