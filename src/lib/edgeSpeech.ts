import 'server-only'

/**
 * Free Microsoft neural voices through the "read aloud" service of the Edge browser.
 * It needs no key and costs nothing, but it is not a supported Azure product: Microsoft can change or
 * close it without notice. `KIVORA_EDGE_TTS=off` turns it off without a code change.
 */
export async function synthesizeEdgeSpeech(
  text: string,
  voice: string,
  { signal, timeout }: { signal: AbortSignal; timeout: number },
) {
  const { EdgeTTS } = await import('node-edge-tts')
  const speech = new EdgeTTS({ voice, lang: 'en-US', timeout })
  const chunks: Buffer[] = []
  signal.throwIfAborted()
  // Leaving the loop, by abort or error, closes the connection inside the library.
  for await (const chunk of speech.streamAudio(text)) {
    signal.throwIfAborted()
    if (Buffer.isBuffer(chunk)) chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
