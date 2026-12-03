'use server'

import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { getClientIp, hashSecurityValue, isRateLimited, recordSecurityEvent } from '@/features/security/lib/security'
import { SIGNUP_MIN_PASSWORD_LENGTH, SIGNUP_USERNAME_PATTERN } from '@/features/auth/lib/signupValidation'
import { isPasswordPwned, PWNED_PASSWORD_MESSAGE } from '@/features/auth/lib/pwnedPassword'

const signupEmail = z.string().trim().toLowerCase().pipe(z.email({ error: 'Informe um e-mail válido.' }).max(254))
const SIGNUP_SCHEMA = z.object({
  username: z.string().trim().toLowerCase().refine(
    username => !username || SIGNUP_USERNAME_PATTERN.test(username),
    { error: 'Use de 3 a 24 caracteres no nome de usuário. São aceitas letras, números e underscore.' },
  ).optional(),
  email: signupEmail,
  password: z.string()
    .min(SIGNUP_MIN_PASSWORD_LENGTH, { error: `Use pelo menos ${SIGNUP_MIN_PASSWORD_LENGTH} caracteres na senha.` })
    .refine(password => new TextEncoder().encode(password).length <= 72, { error: 'A senha ultrapassa o tamanho máximo permitido.' }),
  confirmPassword: z.string().max(72),
  website: z.string().max(512).optional(),
}).refine(input => input.password === input.confirmPassword, { error: 'As senhas não conferem.' })

type SignupResult = { ok: true } | { ok: false; error: string }

function getSignupRedirectUrl() {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.NODE_ENV === 'production' ? 'https://english-kivora.vercel.app' : 'http://localhost:3000')
  return new URL('/auth/confirm', siteUrl).href
}

async function signupLimited(ip: string, email: string) {
  const [ipLimited, emailLimited] = await Promise.all([
    isRateLimited('signup_request_ip', ip, 8, 15 * 60),
    isRateLimited('signup_request_email', hashSecurityValue(email), 4, 15 * 60),
  ])
  return ipLimited || emailLimited
}

export async function resendSignupConfirmation(input: string): Promise<SignupResult> {
  const parsed = signupEmail.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'Informe um e-mail válido.' }
  if (await signupLimited(await getClientIp(), parsed.data)) {
    return { ok: false, error: 'Aguarde alguns minutos antes de solicitar outro e-mail.' }
  }
  const supabase = await createClient()
  const { error } = await supabase.auth.resend({
    type: 'signup', email: parsed.data, options: { emailRedirectTo: getSignupRedirectUrl() },
  })
  if (error?.status === 429) return { ok: false, error: 'Aguarde alguns minutos antes de solicitar outro e-mail.' }
  if (error && !['user_not_found', 'email_exists', 'user_already_exists'].includes(error.code ?? '')) {
    return { ok: false, error: 'Não foi possível solicitar o link agora. Tente novamente em instantes.' }
  }
  return { ok: true }
}

export async function requestSignupVerification(input: unknown): Promise<SignupResult> {
  const parsed = SIGNUP_SCHEMA.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }

  const { username, email, password, website } = parsed.data
  if (website?.trim()) return { ok: true }

  const ip = await getClientIp()
  if (await signupLimited(ip, email)) {
    return { ok: false, error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' }
  }

  // Supabase's own leaked-password check needs the Pro plan, so the app does it.
  if (await isPasswordPwned(password)) return { ok: false, error: PWNED_PASSWORD_MESSAGE }

  const supabase = await createClient()
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { username: username || `membro_${randomBytes(8).toString('hex')}` },
      emailRedirectTo: getSignupRedirectUrl(),
    },
  })

  // Supabase may return an obfuscated user or an explicit duplicate error,
  // depending on the Auth settings. Keep the public response identical.
  if (!error || error.code === 'user_already_exists' || error.code === 'email_exists') return { ok: true }

  await recordSecurityEvent({
    eventType: 'signup_request_failed',
    severity: 'medium',
    identifier: email,
    ipAddress: ip,
    route: '/register',
    metadata: { code: error.code ?? null },
  })

  if (error.code === 'weak_password') return { ok: false, error: 'Escolha uma senha mais forte.' }
  if (error.code === 'over_email_send_rate_limit' || error.code === 'over_request_rate_limit') {
    return { ok: false, error: 'Aguarde alguns minutos antes de solicitar outro e-mail.' }
  }
  if (error.code === 'unexpected_failure' || error.code === 'email_address_not_authorized' || (error.status && error.status >= 500)) {
    return { ok: false, error: 'O cadastro está temporariamente indisponível. Tente novamente mais tarde.' }
  }
  return { ok: false, error: 'Não foi possível criar sua conta. Confira os dados ou tente outro nome de usuário.' }
}
