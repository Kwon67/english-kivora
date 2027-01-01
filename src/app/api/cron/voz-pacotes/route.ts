import { MPEGDecoder } from 'mpg123-decoder'
import { readPublishedAudio } from '@/lib/publishedAudio.server'
import { staticAudioUrl } from '@/lib/staticAudio'
import { createAdminClient } from '@/lib/supabase/server'
import { parseTtsVoice, synthesizeSpeechToBuffer } from '@/lib/tts'
import { playbackRole } from '@/lib/voices'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300

const SIZE = 400
type Row = { id: string; english_phrase: string; audio_url: string | null }

export async function GET(request: Request) {
  if (process.env.VERCEL_ENV !== 'preview' || Date.now() > Date.parse('2027-01-01T06:00:00Z'))
    return new Response(null, { status: 404 })
  const part = Number(new URL(request.url).searchParams.get('parte') || 0)
  const db = createAdminClient()
  if (!db) return new Response(null, { status: 503 })
  const { data, error } = await db.from('cards').select('id,english_phrase,audio_url').order('id').range(part * SIZE, part * SIZE + SIZE - 1)
  if (error) return Response.json({ error: 'banco' }, { status: 500 })

  const counts: Record<string, number> = {}
  const flagged: unknown[] = []
  const queue = [...(data as Row[])]
  await Promise.all(Array.from({ length: 6 }, async () => {
    // One decoder per worker: resetting it between files must not disturb another worker.
    const decoder = new MPEGDecoder()
    await decoder.ready
    for (let card = queue.pop(); card; card = queue.pop()) {
      const text = card.english_phrase.trim()
      const url = card.audio_url || ''
      const isRoute = url.startsWith('/api/card-audio/')
      const role = isRoute ? playbackRole(parseTtsVoice(new URL(url, 'http://x').searchParams.get('voice'))) : 'lauren'
      let source = 'na_hora'
      try {
        let audio: Buffer | null = null
        if (staticAudioUrl(text, role)) {
          source = 'estatico'
          audio = await readPublishedAudio(text, role)
        } else if (url.startsWith('http')) {
          source = 'arquivo'
          const response = await fetch(url, { signal: AbortSignal.timeout(15000), cache: 'no-store' })
          if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) throw new Error('http ' + response.status)
          audio = Buffer.from(await response.arrayBuffer())
        } else {
          audio = await synthesizeSpeechToBuffer(text, role)
        }
        if (!audio) throw new Error('sem bytes')
        counts[source] = (counts[source] || 0) + 1
        const { channelData, samplesDecoded, sampleRate, errors } = decoder.decode(new Uint8Array(audio))
        const samples = channelData[0]
        const frame = Math.round(sampleRate * 0.02)
        let peak = 0
        let voiced = 0
        for (let start = 0; start < samplesDecoded; start += frame) {
          let sum = 0
          const end = Math.min(start + frame, samplesDecoded)
          for (let i = start; i < end; i++) { sum += samples[i] * samples[i]; peak = Math.max(peak, Math.abs(samples[i])) }
          if (Math.sqrt(sum / (end - start)) > 0.01) voiced += (end - start) / sampleRate
        }
        const edge = Math.round(sampleRate * 0.03)
        let tail = 0
        for (let i = Math.max(0, samplesDecoded - edge); i < samplesDecoded; i++) tail += samples[i] * samples[i]
        tail = Math.sqrt(tail / edge)
        await decoder.reset()
        const letters = text.replace(/[^\p{L}\p{N}]/gu, '').length
        const perLetter = voiced / Math.max(letters, 1)
        const why = [
          errors.length ? 'erro_decodificar' : '',
          peak < 0.05 || voiced < 0.15 ? 'mudo' : '',
          tail > 0.04 ? 'cortado_no_fim' : '',
          letters > 10 && perLetter < 0.035 ? 'curto_demais' : '',
          letters > 10 && perLetter > 0.16 ? 'longo_demais' : '',
        ].filter(Boolean)
        if (why.length) flagged.push({ id: card.id, source, why, letters, voiced: +voiced.toFixed(2), seconds: +(samplesDecoded / sampleRate).toFixed(2), tail: +tail.toFixed(3) })
      } catch (failure) {
        flagged.push({ id: card.id, source, why: ['nao_tocou'], detail: (failure as Error).message.slice(0, 80) })
      }
    }
    decoder.free()
  }))
  return Response.json({ part, cards: data.length, counts, flaggedTotal: flagged.length, flagged: flagged.slice(0, 40) })
}
