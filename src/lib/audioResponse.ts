/**
 * Sends an MP3 built on the server. Safari (every iPhone browser) asks for media in byte ranges and
 * refuses to play a source that answers a range request with the whole file, so ranges are honoured here.
 */
export function audioResponse(request: Request, audio: Uint8Array, cacheControl: string) {
  const headers = {
    'Content-Type': 'audio/mpeg',
    'Accept-Ranges': 'bytes',
    'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff',
  }
  const size = audio.length
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range')?.trim() ?? '')
  if (range && (range[1] || range[2])) {
    // "bytes=-N" asks for the last N bytes.
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1
    if (start >= size || start > end) {
      return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${size}` } })
    }
    const part = new Uint8Array(audio.subarray(start, end + 1))
    return new Response(part, {
      status: 206,
      headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(part.length) },
    })
  }
  return new Response(new Uint8Array(audio), { headers: { ...headers, 'Content-Length': String(size) } })
}
