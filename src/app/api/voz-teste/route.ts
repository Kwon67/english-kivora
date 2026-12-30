import { synthesizeSpeechToBuffer, TtsError } from '@/lib/tts'

// Temporary check of the free voice on a preview deployment. Never goes to main.
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  if (process.env.VERCEL_ENV !== 'preview') return new Response(null, { status: 404 })
  const started = Date.now()
  try {
    const audio = await synthesizeSpeechToBuffer('Do you know the time?')
    return Response.json({ ok: true, bytes: audio.length, ms: Date.now() - started })
  } catch (error) {
    return Response.json({ ok: false, code: error instanceof TtsError ? error.code : 'unexpected', ms: Date.now() - started })
  }
}
