import index from './staticAudioIndex.json'
import type { AudioVoice } from './audioRoles'

const ready: Readonly<Record<string, string>> = index
export function staticAudioUrl(text?: string | null, voice: AudioVoice = 'lauren') {
  const hash = text && ready[voice + ':' + text.trim().normalize('NFC')]
  return hash ? '/audio/kivora/' + hash + '.mp3' : null
}

/**
 * A frase tem voz para o aluno: link salvo no card ou gravação publicada no catálogo
 * (as gravações da ElevenLabs ficam em public/audio/kivora, não no banco).
 */
export function hasCardAudio(card: { audio_url?: string | null; english_phrase?: string | null }) {
  return Boolean(card.audio_url || staticAudioUrl(card.english_phrase))
}
