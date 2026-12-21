import { type NextRequest, NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { GOOGLE_NEXT_COOKIE } from '@/features/auth/lib/googleAuth'
import type { GoogleNotice } from '@/features/auth/lib/googleNotice'
import { studyReturnPath } from '@/features/auth/lib/studyReturnPath'
import { getUserOnboardingStatus, shouldRequireOnboarding } from '@/features/onboarding/lib/onboardingStatus'
import { getRequestIp, recordSecurityEvent } from '@/features/security/lib/security'
import { createClient } from '@/lib/supabase/server'

function redirectTo(path: string) {
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: path, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  })
  response.cookies.set(GOOGLE_NEXT_COOKIE, '', { path: '/', maxAge: 0 })
  return response
}

/**
 * Same landing as the password login. The proxy guards every one of these pages, so a second factor still stops at
 * /login/mfa and a new account still goes through the introduction (A1) before anything else.
 */
async function landingPath(supabase: SupabaseClient, userId: string) {
  try {
    const [profile, onboarding] = await Promise.all([
      supabase.from('profiles').select('role,created_at').eq('id', userId).maybeSingle(),
      getUserOnboardingStatus(supabase, userId),
    ])
    if (profile.data?.role === 'admin' && !shouldRequireOnboarding(onboarding.row, profile.data)) return '/admin/dashboard'
  } catch {
    // A failed lookup must not undo a sign-in that already worked.
  }
  return '/home'
}

/** Google sends the person here through Supabase, with either a one-time code or the reason it did not work. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const next = studyReturnPath(request.cookies.get(GOOGLE_NEXT_COOKIE)?.value)
  const code = params.get('code')
  const event = { ipAddress: getRequestIp(request), userAgent: request.headers.get('user-agent'), route: '/auth/callback' }

  if (code && code.length <= 256) {
    const supabase = await createClient()
    const result = await supabase.auth.exchangeCodeForSession(code).catch(() => null)
    const session = result && !result.error ? result.data?.session : null
    if (session) {
      await recordSecurityEvent({
        ...event, eventType: 'login_success', severity: 'low', actorUserId: session.user.id, metadata: { provider: 'google' },
      }).catch(() => null)
      return redirectTo(next ?? await landingPath(supabase, session.user.id))
    }
  }

  // Supabase also answers access_denied for a blocked sign-up, and then names the reason in error_code.
  const reason = params.get('error_code')
  const cancelled = params.get('error') === 'access_denied' && (!reason || reason === 'access_denied')
  if (!cancelled) {
    await recordSecurityEvent({
      ...event, eventType: 'login_failed', severity: 'medium', metadata: { provider: 'google', code: (reason ?? 'exchange_failed').slice(0, 80) },
    }).catch(() => null)
  }
  const back = new URLSearchParams({ google: (cancelled ? 'cancelled' : 'failed') satisfies GoogleNotice })
  if (next) back.set('next', next)
  return redirectTo('/login?' + back)
}
