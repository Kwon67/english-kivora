import { useLayoutEffect, useRef } from 'react'

/**
 * Uma tela de fim abre no topo, no mesmo quadro em que aparece, sem herdar a rolagem do último exercício.
 * `screen` é o nome da tela de fim, ou null enquanto a sessão corre. Quem já entra numa tela de fim (voltar do navegador)
 * fica onde o navegador puser.
 */
export function useOpenAtTop(screen: string | null) {
  const last = useRef(screen)
  useLayoutEffect(() => {
    if (screen && screen !== last.current) window.scrollTo({ top: 0, behavior: 'instant' })
    last.current = screen
  }, [screen])
}
