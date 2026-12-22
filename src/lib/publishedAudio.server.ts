import 'server-only'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { staticAudioUrl } from './staticAudio'
import type { AudioVoice } from './audioRoles'

/**
 * Where the published MP3s can be read over HTTP. The generated deployment address (VERCEL_URL) sits behind
 * Vercel's login, so it answers with a redirect; the public domain is open and comes first. The caller checks
 * the bytes against the hash in the file name, so the address never decides what is played.
 */
function recordingOrigins() {
  const addresses = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
  ].flatMap((value) => {
    const address = value?.trim()
    if (!address) return []
    const url = address.includes('://') ? address : 'https://' + address
    return URL.canParse(url) ? [new URL(url).origin] : []
  })
  return [...new Set(addresses)]
}

async function download(path: string) {
  for (const origin of recordingOrigins()) {
    try {
      const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(5000), redirect: 'error' })
      if (response.ok && response.headers.get('content-type')?.startsWith('audio/mpeg'))
        return Buffer.from(await response.arrayBuffer())
      await response.body?.cancel()
    } catch {
      // This address did not answer with the recording; the next one may.
    }
  }
  return null
}

/** Serve protected exercises without redirecting to a URL that identifies the answer. */
export async function readPublishedAudio(text: string, voice: AudioVoice) {
  const path = staticAudioUrl(text, voice)
  if (!path) return null
  try {
    const audio = process.env.VERCEL === '1' ? await download(path) : await readFile(process.cwd() + '/public' + path)
    return audio && path.endsWith('/' + createHash('sha256').update(audio).digest('hex') + '.mp3') ? audio : null
  } catch {
    return null
  }
}
