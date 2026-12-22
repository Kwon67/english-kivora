/**
 * Põe o começo de `element` na tela, no mesmo quadro, só quando ele ficou para cima: quem rolou para ver o fim de um item
 * comprido não precisa voltar sozinho para começar o próximo. Se o começo já está à vista, a página não se mexe.
 */
export function placeAtStart(element: Element | null | undefined) {
  if (!element) return
  const top = element.getBoundingClientRect().top - (parseFloat(getComputedStyle(element).scrollMarginTop) || 0)
  if (top < -1) window.scrollTo({ top: window.scrollY + top, behavior: 'instant' })
}
