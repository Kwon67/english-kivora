import type { GameMode } from '@/types/database.types'

/**
 * A tela que apresenta a lição ("Como funciona") ajuda na primeira vez de cada formato. Da segunda em diante ela só
 * colocava um toque a mais entre "Começar lição" e a primeira frase, todo dia. Aqui fica quais formatos já foram vistos,
 * neste aparelho.
 */
const STORAGE_KEY = 'kivora_lesson_intro_v1'

/** Escuta e fala continuam com o botão: é o toque nele que libera o som e o microfone no celular. */
const NEEDS_A_TAP: ReadonlySet<GameMode> = new Set<GameMode>(['listening', 'speaking'])

type IntroInput = {
  mode: GameMode
  /** Leitura e escrita guiada usam um formato conhecido de outro jeito, então se apresentam à parte. */
  variant?: 'reading' | 'guided-writing' | null
  firstRound: boolean
  hasTimer: boolean
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>

/** Com os dados do site bloqueados no navegador, só de tocar em localStorage já dá erro. */
function browserStorage(): Storage {
  try { return window.localStorage } catch { return { getItem: () => null, setItem: () => {} } }
}

const keyOf = ({ mode, variant }: Pick<IntroInput, 'mode' | 'variant'>) => variant ?? mode

function seenIntros(storage: Storage): string[] {
  try {
    const saved: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

export function canSkipIntro(input: IntroInput, storage: Storage = browserStorage()): boolean {
  if (input.firstRound || input.hasTimer || NEEDS_A_TAP.has(input.mode)) return false
  return seenIntros(storage).includes(keyOf(input))
}

export function rememberIntro(input: Pick<IntroInput, 'mode' | 'variant'>, storage: Storage = browserStorage()) {
  const seen = seenIntros(storage)
  const key = keyOf(input)
  if (seen.includes(key)) return
  try { storage.setItem(STORAGE_KEY, JSON.stringify([...seen, key])) } catch { /* sem espaço: a apresentação só aparece de novo */ }
}
