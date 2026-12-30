import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { protectJsonPost } from '@/lib/rateLimit'
import { tutorVoice } from '@/lib/audioRoles'
import { consumeRateLimit } from '@/features/security/lib/security'
import { staticAudioUrl } from '@/lib/staticAudio'
import { getTtsProviderConfig, synthesizeSpeechToBuffer } from '@/lib/tts'
import { getTutorScenario } from '@/features/tutor/lib/scenarios'
import { getProAccess } from '@/features/billing/lib/proGate'

export const runtime = 'nodejs'
export const maxDuration = 60
const input = z.object({
  scenario: z.string().max(80),
  text: z.string().trim().min(1).max(4000),
})
/** A reply longer than one synthesis takes is read up to its last whole sentence that fits. */
function speakable(text: string) {
  if (text.length <= 800) return text
  const start = text.slice(0, 800)
  const end = Math.max(start.lastIndexOf('. '), start.lastIndexOf('? '), start.lastIndexOf('! '))
  return end > 0 ? start.slice(0, end + 1) : start
}
export async function POST(req: Request) {
  const rejected = protectJsonPost(req, { keyPrefix: 'tutor-voice', limit: 30, windowMs: 60000 })
  if (rejected) return rejected
  const client = await createClient()
  const {
    data: { user },
  } = await client.auth.getUser()
  if (!user) return new Response(null, { status: 401 })
  // The tutor is a Pro feature, checked here on the server for every request.
  if (!(await getProAccess(user.id)).pro) return new Response(null, { status: 403 })
  const body = input.safeParse(await req.json().catch(() => null))
  if (!body.success || !getTutorScenario(body.data.scenario)) return new Response(null, { status: 400 })
  const { text, scenario } = body.data
  const voice = tutorVoice(scenario)
  const url = staticAudioUrl(text, voice)
  if (url) return new Response(null, { status: 303, headers: { Location: url, 'Cache-Control': 'no-store' } })
  try {
    // The tutor's replies are new text every time: they use the free Microsoft voice, never a paid one.
    if (req.signal.aborted || getTtsProviderConfig().provider === 'recordings') throw Error('Voz indisponível.')
    const limit = await consumeRateLimit('tutor_free_voice', user.id, 200, 86400)
    if (!limit.allowed || limit.source !== 'persistent' || req.signal.aborted) throw Error('Limite de voz.')
    const audio = await synthesizeSpeechToBuffer(speakable(text), voice, req.signal)
    return new Response(new Uint8Array(audio), {
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return new Response(null, { status: 503 })
  }
}
