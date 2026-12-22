/* eslint-disable */
// @ts-nocheck
import { cookies } from 'next/headers'
<<<<<<< HEAD
import { fakeClient } from './fake'
let last = ''
export async function createClient(_?: any): Promise<any> { last = (await cookies()).get('tela')?.value ?? ''; return fakeClient(last) }
export function createAdminClient(): any { return fakeClient(last) }
=======
import { supabaseAnonKey, supabaseUrl } from '@/lib/supabase/config'
import type { Database } from '@/types/database.types'

/**
 * React answers an identical GET made twice in the same render from memory. A read that must see what this
 * same request has just written needs `fresh`: a request with a signal is always sent.
 */
const sendAgain: typeof fetch = (input, init) => fetch(input, { ...init, signal: init?.signal ?? new AbortController().signal })

export async function createClient(options?: { fresh?: boolean }) {
  const cookieStore = await cookies()

  return createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      ...(options?.fresh ? { global: { fetch: sendAgain } } : {}),
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              const safeOptions = { ...options }
              if (process.env.NODE_ENV !== 'production') {
                safeOptions.secure = false
                safeOptions.sameSite = 'lax'
              }
              cookieStore.set(name, value, safeOptions)
            })
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have proxy refreshing
            // user sessions.
          }
        },
      },
    }
  )
}

export function createAdminClient() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!serviceRoleKey) {
    return null
  }

  return createSupabaseClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}
>>>>>>> fix/revelar-resposta
