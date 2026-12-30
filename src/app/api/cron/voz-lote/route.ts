import { createAdminClient } from '@/lib/supabase/server'
import { generateAndStoreCardAudio } from '@/lib/cardAudio'
import { hasCardAudio } from '@/lib/staticAudio'

// One-off batch that records the public phrases without audio, the same way the admin button does.
// Preview deployment only (behind Vercel login), expires the same day. Never goes to main.
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300

const EXPIRES = Date.parse('2026-12-30T13:00:00Z')

type Row = { id: string; english_phrase: string; audio_url: string | null }

export async function GET(req: Request) {
  if (process.env.VERCEL_ENV !== 'preview' || Date.now() > EXPIRES) return new Response(null, { status: 404 })
  const db = createAdminClient()
  if (!db) return Response.json({ error: 'sem chave de serviço' }, { status: 500 })
  const limit = Math.min(Math.max(Number(new URL(req.url).searchParams.get('limit')) || 0, 0), 150)

  const rows: Row[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from('cards')
      .select('id,english_phrase,audio_url,packs!inner(is_public)')
      .eq('packs.is_public', true)
      .is('audio_url', null)
      .order('id')
      .range(from, from + 999)
    if (error) return Response.json({ error: error.message }, { status: 500 })
    rows.push(...(data as unknown as Row[]))
    if (data.length < 1000) break
  }
  const silent = rows.filter((card) => !hasCardAudio(card))

  const started = Date.now()
  const queue = silent.slice(0, limit)
  let made = 0
  const failed: string[] = []
  let next = 0
  const worker = async () => {
    while (next < queue.length && Date.now() - started < 200_000) {
      const card = queue[next++]
      try {
        await generateAndStoreCardAudio({ supabase: db, card, voice: 'lauren' })
        made++
      } catch (error) {
        failed.push(card.id + ': ' + (error instanceof Error ? error.message : 'erro'))
      }
    }
  }
  await Promise.all([worker(), worker(), worker()])
  return Response.json({ silentBefore: silent.length, made, failed: failed.length, sample: failed.slice(0, 5), ms: Date.now() - started })
}
