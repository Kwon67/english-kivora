'use server'

import { cookies, headers } from 'next/headers'
import { GOOGLE_NEXT_COOKIE, isGoogleAuthEnabled } from '@/features/auth/lib/googleAuth'
import type { GoogleNotice } from '@/features/auth/lib/googleNotice'
import { studyReturnPath } from '@/features/auth/lib/studyReturnPath'
import { getClientIp, isRateLimited } from '@/features/security/lib/security'
import { createClient } from '@/lib/supabase/server'
import { supabaseUrl } from '@/lib/supabase/config'

type StartResult = { ok: true; url: string } | { ok: false; notice: GoogleNotice }

/** Prepare the trip to Google. The provider is checked first, so a click never lands on Supabase's raw error page. */
export async function startGoogleSignIn(next: unknown): Promise<StartResult> {
  if (await isRateLimited('google_start_ip', await getClientIp(), 20, 15 * 60)) return { ok: false, notice: 'busy' }
  if (!(await isGoogleAuthEnabled(0))) return { ok: false, notice: 'off' }

  // Next.js already refuses a server action whose Origin differs from the host. Coming back to the same origin keeps
  // the PKCE cookie readable; Supabase still checks this address against its own allow list.
  const origin = (await headers()).get('origin')
  if (!origin) return { ok: false, notice: 'failed' }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: new URL('/auth/callback', origin).href, skipBrowserRedirect: true },
  })
  if (error || !data.url?.startsWith(`${supabaseUrl}/`)) return { ok: false, notice: 'failed' }

  const destination = studyReturnPath(next)
  const cookieStore = await cookies()
  if (destination) {
    cookieStore.set(GOOGLE_NEXT_COOKIE, destination, {
      httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 10 * 60,
    })
  } else {
    cookieStore.delete(GOOGLE_NEXT_COOKIE)
  }
  return { ok: true, url: data.url }
}
