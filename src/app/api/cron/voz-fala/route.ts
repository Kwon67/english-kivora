import { createHash } from 'crypto'
import { audioResponse } from '@/lib/audioResponse'
import { synthesizeEdgeSpeech } from '@/lib/edgeSpeech'
import { createAdminClient } from '@/lib/supabase/server'
import { synthesizeSpeechToBuffer } from '@/lib/tts'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300

const long = 'That sounds like a lovely plan for the weekend, and I would love to hear more about it. '.repeat(9).slice(0, 798)
const SAMPLES: Record<string, string> = {
  plain: 'Sure! Would you like that for here or to go?',
  money: "That'll be $4.75, please. Your order number is 128.",
  quotes: 'You could say "I\'d like a window seat" & smile.',
  symbols: 'Great job 😊 — see you at 7:30 p.m. <soon>!',
  mixed: 'Try this: "Could I have the bill?" É uma forma educada.',
  shadowing: 'I usually wake up early, make some coffee and check my messages before work.',
  long,
}

export async function GET(request: Request) {
  if (process.env.VERCEL_ENV !== 'preview' || Date.now() > Date.parse('2026-12-30T16:00:00Z'))
    return new Response(null, { status: 404 })
  const url = new URL(request.url)
  if (url.searchParams.get('faixa')) {
    const audio = await synthesizeSpeechToBuffer(SAMPLES.plain, 'lauren')
    return audioResponse(new Request(url, { headers: { range: 'bytes=0-1' } }), audio, 'private, no-store')
  }
  if (url.searchParams.get('privadas')) {
    const db = createAdminClient()
    if (!db) return new Response(null, { status: 503 })
    const { data, error } = await db.from('cards').select('english_phrase').like('audio_url', '/api/card-audio/%').limit(200)
    if (error) return Response.json({ error: 'banco' }, { status: 500 })
    let ok = 0
    const failed: number[] = []
    const queue = data.map((card) => card.english_phrase)
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let text = queue.pop(); text !== undefined; text = queue.pop()) {
        try { await synthesizeSpeechToBuffer(text, 'lauren'); ok++ } catch { failed.push(text.length) }
      }
    }))
    return Response.json({ total: data.length, ok, failed })
  }
  const results: Record<string, unknown> = {}
  for (const [name, text] of Object.entries(SAMPLES)) {
    for (const voice of name === 'plain' ? ['lauren', 'jarnathan', 'siren'] : ['lauren']) {
      const started = Date.now()
      try {
        const audio = await synthesizeSpeechToBuffer(text, voice)
        results[`${name}:${voice}`] = { chars: text.length, bytes: audio.length, ms: Date.now() - started }
      } catch (error) {
        results[`${name}:${voice}`] = { error: (error as Error).message }
      }
    }
  }
  // Safari asks for one file several times: does a second synthesis give the same bytes?
  const hashes = []
  for (let i = 0; i < 2; i++) {
    const audio = await synthesizeEdgeSpeech(SAMPLES.money, 'en-US-AvaMultilingualNeural', { signal: AbortSignal.timeout(20000), timeout: 20000 })
    hashes.push([audio.length, createHash('sha256').update(audio).digest('hex').slice(0, 12)])
  }
  return Response.json({ results, repeated: hashes })
}
