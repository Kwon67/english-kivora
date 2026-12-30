'use client'

import RootState from '@/components/layout/RootState'
import Display from '@/components/ui/Display'
import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react'
import { restoreTutorDraft, type TutorMessage as Message } from '@/features/tutor/lib/tutorDraft'
import {
  AlertCircle,
  ArrowLeft,
  Mic,
  MicOff,
  RefreshCcw,
  Square,
  Volume2,
} from 'lucide-react'
import { generateTutorResponse } from '@/app/actions'
import { getTutorScenario } from '@/features/tutor/lib/scenarios'
import './talk.css'
import Link from 'next/link'
import { navBackTransitionTypes } from '@/lib/navigationTransitions'
import {
  getMicrophoneErrorMessage,
  getMicrophonePermissionHelpMessage,
  requestMicrophoneAccess,
} from '@/lib/microphone'
import { dropParkedMicrophone, openRecognizer } from '@/features/game/lib/openRecognizer'
import { createTranscriptKeeper } from '@/features/game/lib/speechTranscript'
import SpeechDiagnostics from '@/features/game/components/SpeechDiagnostics'
import { tutorVoice } from '@/lib/audioRoles'
import { attachProgressiveAudio } from '../lib/progressiveAudio'
import { resolvePublishedAudio } from '@/lib/usePublishedAudio'

const NOTHING_HEARD = 'Não ouvi nada. Toque no microfone pra tentar de novo ou escreva sua resposta.'
const MICROPHONE_STUCK = 'O microfone abriu, mas o som não está chegando. Escreva sua resposta ou feche o navegador por completo e abra de novo.'
const QUIET_HINT_MS = 6_000
const OPENING_HINT_MS = 12_000
const LISTEN_LIMIT_MS = 40_000
const FINAL_TEXT_WAIT_MS = 1_200

/** Uma escuta da conversa. `listen` abre, `tap` é o toque no microfone com ela aberta, `drop` larga sem mandar nada. */
type TutorEar = { closesItself: boolean; listen: () => void; tap: () => void; drop: () => void }

/** 20 ms of silence. */
const SILENCE = 'data:audio/wav;base64,UklGRmQBAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=='

export default function TutorSession({ userId, scenarioId, premiumSpeech = false }: { userId: string; scenarioId: string; premiumSpeech?: boolean }) {
  const scenario = getTutorScenario(scenarioId)
  const storageKey = `kivora-tutor-draft-v1:${userId}:${scenarioId}`
  const [ready, setReady] = useState(false)
  const [storageFailed, setStorageFailed] = useState(false)
  const [messages, setMessages] = useState<Message[]>(scenario ? [{role:'assistant',content:scenario.initialMessage}] : [])
  const [isListening, setIsListening] = useState(false)
  /** O navegador diz que começou antes de o microfone abrir; "Ouvindo" só vale quando o som entra. */
  const [micOpen, setMicOpen] = useState(false)
  /** O microfone está aberto há um tempo e nada chegou. */
  const [quiet, setQuiet] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [textInput, setTextInput] = useState('')

  const roomRef = useRef<HTMLElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const historyRef = useRef<HTMLOListElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const followLatest = useRef(true)
  const scrollAnchor = useRef<{ turn: HTMLElement; top: number } | null>(null)
  const [firstMessageOffset, setFirstMessageOffset] = useState(0)
  const earRef = useRef<TutorEar | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const messagesRef = useRef<Message[]>(messages)
  const requestLock = useRef(false)
  const generation = useRef(0)
  const audioRequest = useRef<AbortController | null>(null)
  const audioUrl = useRef('')
  const stopAudio = useCallback(() => {
    audioRequest.current?.abort(); audioRequest.current = null
    if (audioRef.current) {
      const audio = audioRef.current
      audio.onended = audio.onerror = null
      audio.pause(); audio.removeAttribute('src'); audio.load()
      audioRef.current = null
    }
    if (audioUrl.current) { URL.revokeObjectURL(audioUrl.current); audioUrl.current = '' }
    setIsSpeaking(false)
  }, [])
  const speak = useCallback(async (text: string,audioPermit?:string) => {
    stopAudio()
    dropParkedMicrophone()
    const controller = new AbortController(); audioRequest.current = controller
    setIsSpeaking(true); setError(null)
    // Safari only lets a player start from the tap itself, and a new reply takes longer than that to
    // arrive: start this player now, in silence, and hand it the voice when it comes.
    const audio = new Audio(SILENCE)
    audioRef.current = audio
    void audio.play()?.catch(() => undefined)
    try {
      const saved = await resolvePublishedAudio(text,tutorVoice(scenarioId))
      if(controller.signal.aborted) return
      let source = saved || ''
      if (!saved) {
        const response = await fetch('/api/tts/tutor', {
          method:'POST', headers:{'content-type':'application/json'},
          body:JSON.stringify({scenario:scenarioId,text,audioPermit}), signal:controller.signal,
        })
        if (!response.ok) throw Error('Áudio indisponível.')
        if (controller.signal.aborted) return
        const streaming = premiumSpeech && attachProgressiveAudio(response,controller.signal)
        if (streaming) source=streaming
        else {
          const blob=await response.blob()
          if(controller.signal.aborted) return
          source=URL.createObjectURL(blob)
        }
        audioUrl.current = source
      }
      audio.src = source
      audio.onended = () => { if (!controller.signal.aborted) stopAudio() }
      const unavailable = () => {
        if (!controller.signal.aborted) { stopAudio(); setError('Não foi possível reproduzir o áudio. Continue pelo texto ou tente ouvir novamente.') }
      }
      audio.onerror = unavailable
      await audio.play().catch(reason => { if (!audio.error) throw reason })
    } catch {
      if (!controller.signal.aborted) { stopAudio(); setError('Áudio indisponível. Você pode continuar pelo texto e tentar ouvir novamente.') }
    }
  }, [stopAudio,scenarioId,premiumSpeech])

  const updateMessages = useCallback((next: Message[]) => {
    const prefix = next.indexOf(messagesRef.current[0])
    const removed = next.length - 24 - prefix
    if (prefix >= 0 && removed > 0) {
      const transcript = scrollRef.current
      if (transcript && !followLatest.current) {
        const edge = transcript.getBoundingClientRect().top
        const remaining = Array.from(historyRef.current?.children ?? []).slice(removed)
        const turn = remaining.find((element): element is HTMLElement =>
          element instanceof HTMLElement && element.getBoundingClientRect().bottom > edge)
        if (turn) scrollAnchor.current = { turn, top: turn.getBoundingClientRect().top }
      }
      setFirstMessageOffset(offset => offset + removed)
    }
    messagesRef.current = next.slice(-24)
    setMessages(messagesRef.current)
  }, [])
  const handleUserMessage = useCallback(async (content: string, retry = false) => {
    if (!ready || requestLock.current || !scenario || (!retry && !content.trim())) return
    // Keep the pending user turn in place on failure; retry never appends it again.
    if (!retry && messagesRef.current.at(-1)?.role === 'user') return
    requestLock.current = true
    const token = ++generation.current
    const history = retry ? messagesRef.current : [...messagesRef.current, {role:'user' as const,content:content.trim().slice(0,2000)}]
    updateMessages(history); setTextInput(''); setIsProcessing(true); setError(null)
    try {
      const response = await generateTutorResponse(history.slice(-24).map(m => ({role:m.role,content:m.content})),scenario.id)
      if (generation.current !== token) return
      if ('error' in response) { setError(response.error || 'Não foi possível receber a resposta. Tente novamente.'); return }
      updateMessages([...history,{role:'assistant',content:response.content,tip:response.tip,audioPermit:'audioPermit' in response ? response.audioPermit : undefined}])
    } catch {
      if (generation.current === token) setError('Não foi possível receber a resposta. Sua mensagem foi preservada. Tente novamente.')
    } finally {
      if (generation.current === token) { requestLock.current = false; setIsProcessing(false) }
    }
  }, [ready, scenario, updateMessages])

  useEffect(() => {
    try {
      const draft = restoreTutorDraft(sessionStorage.getItem(storageKey))
      if (draft?.messages.length) { updateMessages(draft.messages); setTextInput(draft.input) }
    } catch { setStorageFailed(true) }
    setReady(true)
    const requests = generation
    return () => { requests.current++; requestLock.current=false; stopAudio() }
  }, [storageKey, updateMessages, stopAudio])
  useEffect(() => {
    if (!ready) return
    try { sessionStorage.setItem(storageKey,JSON.stringify({version:1,messages,input:textInput})) }
    catch { setStorageFailed(true) }
  }, [ready, storageKey, messages, textInput])
  const keepLatestVisible = useCallback(() => {
    const transcript = scrollRef.current
    if (transcript && followLatest.current) transcript.scrollTop = transcript.scrollHeight
  }, [])

  useLayoutEffect(() => {
    const anchor = scrollAnchor.current
    scrollAnchor.current = null
    const transcript = scrollRef.current
    if (anchor?.turn.isConnected && transcript && !followLatest.current) {
      transcript.scrollTop += anchor.turn.getBoundingClientRect().top - anchor.top
    } else {
      keepLatestVisible()
    }
  }, [messages, isProcessing, keepLatestVisible])

  useEffect(() => {
    const transcript = scrollRef.current
    const history = historyRef.current
    if (!transcript || !history || typeof ResizeObserver === 'undefined') return

    const observer = new ResizeObserver(keepLatestVisible)
    observer.observe(transcript)
    observer.observe(history)
    return () => observer.disconnect()
  }, [keepLatestVisible])

  useEffect(() => {
    const viewport = window.visualViewport
    const room = roomRef.current
    const input = inputRef.current
    if (!viewport || !room || !input) return

    let frame = 0
    /** Where the room starts while the keyboard is closed. */
    let rest: number | null = null
    const release = () => {
      rest = null
      delete room.dataset.keyboard
      room.style.removeProperty('--tutor-keyboard-top')
      room.style.removeProperty('--tutor-keyboard-room')
    }
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const keyboardOpen = document.activeElement === input &&
          viewport.scale <= 1.05 && window.innerHeight - viewport.height > 100
        if (!keyboardOpen) return release()
        // Pinned, the room has no place in the page to go back to: Safari pushes the screen up under the keyboard, and the room
        // starts below the top bar or, when that is already out of sight, at the top of what is left.
        if (getComputedStyle(room).position === 'fixed') {
          rest ??= room.offsetTop
          room.style.setProperty('--tutor-keyboard-top', `${Math.max(rest, Math.ceil(viewport.offsetTop) + 8)}px`)
          room.dataset.keyboard = ''
        }
        const height = Math.floor(viewport.offsetTop + viewport.height - room.getBoundingClientRect().top - 8)
        if (height > 0) room.style.setProperty('--tutor-keyboard-room', `${height}px`)
      })
    }

    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    input.addEventListener('focus', update)
    input.addEventListener('blur', update)
    return () => {
      cancelAnimationFrame(frame)
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      input.removeEventListener('focus', update)
      input.removeEventListener('blur', update)
      release()
    }
  }, [])

  useEffect(() => {
    const device = openRecognizer()
    if (!device) return
    const { recognizer, closesItself } = device
    recognizer.continuous = false
    // O iPhone às vezes recomeça o texto depois de uma pausa e entrega só o fim da frase: por isso o rascunho é
    // guardado pedaço a pedaço e a mensagem sai quando a escuta fecha.
    recognizer.interimResults = true
    recognizer.lang = 'en-US'
    const keeper = createTranscriptKeeper()
    let said = ''
    let open = false
    let restarts = 0
    /** Ficou aberto um bom tempo sem ouvir nada, e não só um toque a mais. */
    let waited = false
    /** Nos outros aparelhos a escuta nova só abre depois do `end` da anterior. */
    let reopening = false
    let hint: ReturnType<typeof setTimeout> | undefined
    let limit: ReturnType<typeof setTimeout> | undefined

    /** Fecha a tentativa. Com algo dito, vira mensagem; sem nada, a tela diz por quê em vez de só apagar. */
    const close = (problem: string | null = NOTHING_HEARD) => {
      if (!open) return
      open = reopening = false
      clearTimeout(hint); clearTimeout(limit)
      setIsListening(false); setMicOpen(false); setQuiet(false)
      const message = said
      said = ''
      if (message) { restarts = 0; void handleUserMessage(message) }
      else if (problem) setError(problem)
    }
    const hintAfter = (delay: number) => {
      clearTimeout(hint)
      hint = setTimeout(() => { waited = true; setQuiet(true) }, delay)
    }
    const finishListening = () => { if (said && closesItself) recognizer.release?.(); else recognizer.stop() }
    const listen = () => {
      keeper.reset(); said = ''; open = true
      setIsListening(true); setMicOpen(false); setQuiet(false); setError(null)
      reopening = false
      clearTimeout(limit)
      hintAfter(OPENING_HINT_MS)
      limit = setTimeout(() => { finishListening(); close() }, LISTEN_LIMIT_MS)
      try { recognizer.start() } catch { close('O microfone não abriu. Toque de novo ou escreva sua resposta.') }
    }

    recognizer.onaudiostart = () => { if (open) { setMicOpen(true); hintAfter(QUIET_HINT_MS) } }
    recognizer.onresult = (event) => {
      if (!open) return
      clearTimeout(hint)
      setMicOpen(true); setQuiet(false)
      said = keeper.take(Array.from(event.results, (result) => ({ text: result[0]?.transcript ?? '', isFinal: result.isFinal })), Date.now())
    }
    recognizer.onerror = ({ error: reason }) => {
      if (reason === 'not-allowed' || reason === 'service-not-allowed') close(`Microfone bloqueado. ${getMicrophonePermissionHelpMessage()}`)
      else if (reason === 'audio-capture') close('Não consegui capturar áudio. Verifique se outro app está usando o microfone.')
      else if (reason === 'start-failed' || reason === 'network') close('O reconhecimento de voz não respondeu. Toque no microfone pra tentar de novo ou escreva sua resposta.')
      else if (!reopening) close()
    }
    recognizer.onend = () => { if (reopening) listen(); else close() }

    earRef.current = {
      closesItself,
      listen() { restarts = 0; waited = false; listen() },
      tap() {
        if (!open) return
        if (said) {
          // No iPhone cortar a escuta deixa a próxima surda: manda o que já chegou e deixa fechar sozinha.
          if (closesItself) { clearTimeout(limit); limit = setTimeout(() => { finishListening(); close() }, FINAL_TEXT_WAIT_MS) }
          else recognizer.stop()
          return
        }
        // Parar é parar: o próximo toque ouve de novo. Depois do aviso de que nada chegou, o toque já reabre.
        if (!waited) { (recognizer.pause ?? recognizer.stop).call(recognizer); close(null); return }
        if (restarts > 0) { recognizer.stop(); close(MICROPHONE_STUCK); return }
        restarts += 1
        if (closesItself) { recognizer.stop(); listen(); return }
        reopening = true
        setMicOpen(false); setQuiet(false)
        recognizer.stop()
      },
      drop() { said = ''; close(null); recognizer.abort?.() },
    }

    return () => {
      open = false
      clearTimeout(hint); clearTimeout(limit)
      earRef.current = null
      recognizer.abort?.()
      recognizer.onstart = recognizer.onaudiostart = recognizer.onresult = recognizer.onend = recognizer.onerror = null
    }
  }, [handleUserMessage])

  const toggleListening = async () => {
    const ear = earRef.current
    if (!ear) {
      setError('Reconhecimento de voz indisponível neste navegador.')
      return
    }

    if (isListening) { ear.tap(); return }

    stopAudio()
    setError(null)

    // No iPhone o próprio reconhecimento pede o microfone, e abrir outro antes atrapalha a escuta.
    if (ear.closesItself) { ear.listen(); return }

    const token = generation.current
    try {
      await requestMicrophoneAccess()
      if (generation.current !== token || earRef.current !== ear) return
      ear.listen()
    } catch (err) {
      if (generation.current !== token) return
      console.error('Microphone permission error:', err)
      setIsListening(false)
      setError(getMicrophoneErrorMessage(err))
    }
  }

  if (!scenario) {
    return (
      <div className="gm" data-granola="tutor">
        <header>
          <p className="gm-eyebrow">Tutor de conversação</p>
          <Display className="gm-display--md">Cenário <em>não encontrado.</em></Display>
          <p className="gm-sub">Esse cenário de conversa não existe ou foi removido. Escolha outro no catálogo do tutor.</p>
          <div className="gm-actions"><Link href="/tutor" transitionTypes={navBackTransitionTypes} prefetch={false} className="g-pill">Ver cenários</Link></div>
        </header>
      </div>
    )
  }

  const activeScenario = scenario
  const pendingReply = messages.at(-1)?.role === 'user'
  const sessionState = !ready ? 'Carregando conversa…' : isSpeaking ? 'Reproduzindo áudio…' : isProcessing ? 'Aguardando resposta…' : isListening ? (quiet ? 'Ainda não ouvi nada. Se já falou, toque no microfone.' : micOpen ? 'Ouvindo…' : 'Abrindo o microfone…') : 'Sua vez'

  function restartConversation() {
    followLatest.current = true
    scrollAnchor.current = null
    stopAudio()
    generation.current++; requestLock.current=false; earRef.current?.drop()
    setIsProcessing(false); setIsListening(false); setError(null); setTextInput('')
    updateMessages([{role:'assistant',content:activeScenario.initialMessage}])
  }

  return (
    <>
    <section ref={roomRef} className="tutor-room gm-room" data-granola="tutor" aria-labelledby="tutor-room-title">
      <RootState name="room" />
      <header className="tutor-room-header">
        <Link href="/tutor" transitionTypes={navBackTransitionTypes} prefetch={false} className="tutor-back">
          <ArrowLeft size={16} aria-hidden="true" />
          Cenários
        </Link>
        <div className="tutor-room-context">
          <p className="gm-room-eyebrow">{scenario.level} · {scenario.duration} <span>· {scenario.focus}</span></p>
          <h1 id="tutor-room-title">{scenario.name}</h1>
        </div>
        <button type="button" onClick={restartConversation} className="tutor-icon-button" aria-label="Reiniciar conversa" title="Reiniciar conversa">
          <RefreshCcw size={17} aria-hidden="true" />
        </button>
      </header>

      <div
        ref={scrollRef}
        className="tutor-transcript"
        role="log"
        aria-label="Transcrição da conversa"
        aria-relevant="additions"
        tabIndex={0}
        onScroll={(event) => {
          const transcript = event.currentTarget
          followLatest.current = transcript.scrollHeight - transcript.clientHeight - transcript.scrollTop < 48
        }}
      >
        <ol ref={historyRef} className="tutor-history" role="list">
          {messages.map((msg, index) => (
            <li key={firstMessageOffset + index} className="tutor-turn" data-speaker={msg.role}>
              <div className="tutor-message">
                <div className="tutor-message-heading">
                  <span lang={msg.role === 'assistant' ? 'en' : undefined}>
                    {msg.role === 'user' ? 'Você' : scenario.assistantRole}
                  </span>
                  {msg.role === 'assistant' && (
                    <button type="button" onClick={() => void speak(msg.content,msg.audioPermit)} className="tutor-icon-button" aria-label={`Ouvir resposta ${Math.floor((firstMessageOffset + index) / 2) + 1}`} title="Ouvir resposta">
                      <Volume2 size={17} aria-hidden="true" />
                    </button>
                  )}
                </div>
                <p lang="en">{msg.content}</p>
              </div>
              {msg.tip && (
                <aside className="tutor-language-tip" aria-label="Dica de inglês">
                  <p>{msg.tip}</p>
                </aside>
              )}
            </li>
          ))}
          {isProcessing && (
            <li className="tutor-turn" data-speaker="assistant" aria-hidden="true">
              <div className="tutor-message">
                <div className="tutor-message-heading"><span lang="en">{scenario.assistantRole}</span></div>
                <span className="tutor-typing"><i /><i /><i /></span>
              </div>
            </li>
          )}
        </ol>
      </div>

      <div className="tutor-composer">
        {error && (
          <div role="alert" className="tutor-error">
            <AlertCircle size={16} aria-hidden="true" />
            <p>{error}</p>
          </div>
        )}
        {pendingReply && !isProcessing && (
          <div className="tutor-retry">
            <p>Sua última mensagem está aguardando resposta.</p>
            <button type="button" className="gm-link" onClick={() => {
              inputRef.current?.focus()
              void handleUserMessage('', true)
            }}>Tentar resposta novamente</button>
          </div>
        )}
        <form onSubmit={(event) => {
          event.preventDefault()
          const message = textInput.trim()
          if (message) void handleUserMessage(message)
        }}>
          <label htmlFor="tutor-response" className="sr-only">Sua resposta em inglês</label>
          <div className="tutor-compose-row">
            {isSpeaking ? (
              <button type="button" onClick={stopAudio} className="tutor-icon-button" aria-label="Parar áudio" title="Parar áudio">
                <Square size={17} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void toggleListening()}
                disabled={!ready || isProcessing || pendingReply}
                className="tutor-icon-button"
                data-recording={isListening || undefined}
                aria-label={quiet ? 'Tentar ouvir de novo' : isListening ? 'Parar gravação' : 'Iniciar gravação'}
                title={quiet ? 'Tentar ouvir de novo' : isListening ? 'Parar gravação' : 'Iniciar gravação'}
              >
                {isListening && !quiet ? <MicOff size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
              </button>
            )}
            <input
              ref={inputRef}
              id="tutor-response"
              maxLength={2000}
              type="text"
              enterKeyHint="send"
              value={textInput}
              onChange={(event) => setTextInput(event.target.value)}
              placeholder="Responda em inglês…"
              disabled={!ready}
              readOnly={isProcessing || isListening || pendingReply}
            />
            <button type="submit" className="tutor-send" disabled={!ready || !textInput.trim() || isProcessing || isListening || pendingReply}>
              Enviar
            </button>
          </div>
        </form>
        <div className="tutor-composer-meta">
          <p role="status">{sessionState}</p>
          <p role={storageFailed ? 'status' : undefined}>
            {storageFailed ? 'A conversa não pôde ser guardada nesta aba. Copie o texto antes de sair.' : 'Histórico salvo só nesta aba.'}
          </p>
        </div>
      </div>
    </section>
    <SpeechDiagnostics />
    </>
  )
}
