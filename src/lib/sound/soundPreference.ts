import { useSyncExternalStore } from 'react'

const KEY = 'kivora_sounds'
const CHANGED = 'kivora:sounds'

/** Ligado até a pessoa desligar. Fica no aparelho: quem estuda no ônibus e em casa pode querer coisas diferentes. */
export function soundOn() {
  try { return localStorage.getItem(KEY) !== 'off' } catch { return true }
}

export function setSoundOn(on: boolean) {
  try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off') } catch { /* Preferência opcional. */ }
  window.dispatchEvent(new Event(CHANGED))
}

function subscribe(changed: () => void) {
  window.addEventListener(CHANGED, changed)
  window.addEventListener('storage', changed)
  return () => { window.removeEventListener(CHANGED, changed); window.removeEventListener('storage', changed) }
}

export const useSoundOn = () => useSyncExternalStore(subscribe, soundOn, () => true)
