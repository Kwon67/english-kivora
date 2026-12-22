import { AUDIO_STOP_EVENT } from '@/lib/audioEvents'
import { withSoundLock } from '@/lib/sound/player'
import { createIosRecognizer, isIosDevice } from './iosRecognizer'
import type { Recognizer } from './speechListener'

type SpeechWindow = Window & { SpeechRecognition?: new () => Recognizer; webkitSpeechRecognition?: new () => Recognizer }

let ios: ReturnType<typeof createIosRecognizer> | null = null

/** O reconhecedor deste aparelho. `closesItself`: não se corta, ele encerra quando a pessoa para de falar. */
export function openRecognizer(): { recognizer: Recognizer; closesItself: boolean } | null {
  const { SpeechRecognition, webkitSpeechRecognition } = window as SpeechWindow
  const Native = SpeechRecognition ?? webkitSpeechRecognition
  if (!Native) return null
  const Recognition = withSoundLock(Native)
  if (!isIosDevice()) return { recognizer: new Recognition(), closesItself: false }
  if (!ios) {
    ios = createIosRecognizer(Recognition)
    // O `detail` é o áudio que vai tocar; sem ele é só um pedido de silêncio.
    window.addEventListener(AUDIO_STOP_EVENT, (event) => { if ((event as CustomEvent).detail instanceof HTMLMediaElement) dropParkedMicrophone() })
  }
  return { recognizer: ios.client(), closesItself: true }
}

/** Um som vai tocar: a escuta que ficou guardada depois de parar não pode continuar aberta por baixo. */
export function dropParkedMicrophone() { ios?.dropParked() }

/** Espera a última escuta fechar antes de tocar som ou trocar de frase, sem prender a pessoa. */
export function whenMicrophoneCloses(run: () => void, limit = 1_500) {
  if (ios) ios.whenClosed(run, limit)
  else run()
}
