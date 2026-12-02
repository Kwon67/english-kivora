import { expect, test, type Locator } from '@playwright/test'

function anchorOffset(section: Locator) {
  return section.evaluate(el => Math.abs(el.getBoundingClientRect().top - parseFloat(getComputedStyle(el).scrollMarginTop)))
}

test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  await page.goto('/')
  await expect(page.locator('html')).toHaveClass(/kivora-landing-scroll/)
})

test('âncora, margem, histórico e retorno à landing', async ({ page }) => {
  const html = page.locator('html')
  await page.locator('[data-hero-copy] a[href="#como-funciona"]').first().click()
  const section = page.locator('#como-funciona')
  await expect(page).toHaveURL(/#como-funciona$/)
  await expect.poll(() => anchorOffset(section)).toBeLessThan(3)
  await expect(section).toBeFocused()
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
  await page.goForward()
  await expect(page).toHaveURL(/#como-funciona$/)
  await page.locator('footer a[href="/terms"]').click()
  await expect(html).not.toHaveClass(/kivora-landing-scroll/)
  await page.goBack()
  await expect(html).toHaveClass(/kivora-landing-scroll/)
})

test('a roda do mouse rola o rodapé nos dois sentidos sem interceptação', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'Exercita a roda de um mouse.')
  const footer = page.locator('#rodape')
  await footer.scrollIntoViewIfNeeded()
  await footer.hover()
  await page.evaluate(() => {
    window.addEventListener('wheel', event => {
      document.documentElement.dataset.wheelPrevented = String(event.defaultPrevented)
    }, { passive: true })
  })
  const start = await page.evaluate(() => scrollY)
  await page.mouse.wheel(0, -180)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(start)
  await expect(page.locator('html')).toHaveAttribute('data-wheel-prevented', 'false')
  await page.mouse.wheel(0, 180)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThanOrEqual(start - 1)
})

test('Como funciona cobre a troca de seção e revela o destino no celular', async ({ page, hasTouch }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const veil = page.locator('[data-section-veil]')
  await veil.evaluate(element => {
    new MutationObserver(() => {
      if (Number(getComputedStyle(element).opacity) > .9) element.setAttribute('data-covered', '')
    }).observe(element, { attributes: true, attributeFilter: ['style'] })
  })
  await page.locator('[data-hero-copy] a[href="#como-funciona"]').click()
  await expect(page).toHaveURL(/#como-funciona$/)
  await expect(veil).toHaveAttribute('data-covered', '')
  await expect(veil).toHaveCSS('opacity', '0')
  const destination = page.locator('#como-funciona')
  await expect(destination).toBeFocused()
  await expect(destination).toHaveCSS('outline-width', '0px')
  if (!hasTouch) {
    await page.keyboard.press('Tab')
    await expect(destination.locator(':focus')).toHaveCSS('outline-style', 'solid')
  }
})

test('menu estreito protege a rolagem e devolve foco e navegação', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 450 })
  const button = page.getByRole('button', { name: 'Abrir menu' })
  await button.click()
  const dialog = page.locator('#kivora-mobile-menu[open]')
  await expect(dialog).toBeVisible()
  await expect(page.locator('html')).toHaveCSS('overflow-y', 'hidden')
  await dialog.evaluate(el => { el.scrollTop = 200 })
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(button).toBeFocused()
  await button.click()
  await dialog.locator('a[href="#faq"]').click()
  await expect(page).toHaveURL(/#faq$/)
  await expect(page.locator('html')).not.toHaveCSS('overflow-y', 'hidden')
  await expect.poll(() => anchorOffset(page.locator('#faq'))).toBeLessThan(4)
})

test('movimento reduzido preserva teclado e FAQ nativos', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const item = page.locator('#faq details').first()
  await item.locator('summary').focus()
  await page.keyboard.press('Enter')
  await expect(item).toHaveAttribute('open', '')
  await page.keyboard.press('Enter')
  await expect(item).not.toHaveAttribute('open', '')
})

test('reativar animações numa visita direta ao FAQ mantém a página utilizável', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  // Leave the document opened by the shared setup. A reload at the hash can
  // restore WebKit's previous scroll position instead of visiting the anchor.
  await page.goto('about:blank')
  await page.goto('/#faq')
  const faq = page.locator('#faq')
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  await expect(faq).toBeInViewport()
  await expect.poll(() => anchorOffset(faq)).toBeLessThan(4)
  for (let toggle = 0; toggle < 2; toggle++) {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(faq).toBeInViewport()
    await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect(faq).toBeInViewport()
  }
  const item = faq.locator('details').first()
  await item.locator('summary').focus()
  await page.keyboard.press('Enter')
  await expect(item).toHaveAttribute('open', '')
  expect(errors).toEqual([])
})

test('títulos mantêm suas linhas ao recarregar e rolar no celular', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'O efeito por linha pertence aos dispositivos com ponteiro fino.')
  const ids = ['practice-title', 'blitz-title', 'pricing-title', 'faq-title']
  // At an anchored reload, the section can start in view before hydration.
  await page.goto('/#como-funciona')
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/kivora-landing-scroll/)
  await page.evaluate(() => document.fonts.ready.then(() => undefined))

  for (const width of [390, 320, 430]) {
    await page.setViewportSize({ width, height: 844 })
    const problems = await page.evaluate(async headingIds => {
      const issues = new Set<string>()
      const nextFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      for (const id of headingIds) {
        const heading = document.getElementById(id)!
        heading.scrollIntoView({ block: 'center', behavior: 'instant' })
        const initialHeight = heading.offsetHeight
        for (let frame = 0; frame < 12; frame++) {
          await nextFrame()
          if (getComputedStyle(heading).opacity !== '1') issues.add(id + ' perdeu a legibilidade')
          if (heading.offsetHeight !== initialHeight) issues.add(id + ' mudou a altura durante o scroll')
        }
      }
      return [...issues]
    }, ids)
    expect(problems, width + ' px').toEqual([])
  }
})

test('cada seção carrega sua ilustração ao percorrer a landing', async ({ page }) => {
  const scenes: string[] = []
  page.on('request', request => {
    if (/\.(riv|wasm)(\?|$)/.test(request.url())) scenes.push(request.url())
  })
  await page.reload()
  await expect(page.locator('main img')).toHaveCount(5)
  await expect(page.locator('[data-hero-art] img')).toHaveAttribute('src', '/images/hero-reading-girl.svg')
  for (const [section, file] of [
    ['#como-funciona', 'open-book.svg'],
    ['#revisoes', 'review-flashcards.svg'],
    ['#conversacao', 'notebook.svg'],
    ['#blitz', 'blitz-landing.webp'],
  ]) {
    const image = page.locator(section).locator('img')
    await image.scrollIntoViewIfNeeded()
    await expect(image).toHaveAttribute('src', '/images/' + file)
    await expect(image).toHaveAttribute('loading', 'lazy')
    await expect(image).toHaveAttribute('alt', '')
    await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true)
  }
  await page.locator('#faq').scrollIntoViewIfNeeded()
  expect(scenes).toEqual([])
})


test('visitantes jogam três rodadas Blitz e reiniciam a demonstração', async ({ page }) => {
  const blitz = page.getByRole('region', { name: 'Blitz', exact: true })
  await blitz.getByRole('button', { name: 'Sente-se', exact: true }).click()
  await expect(blitz.getByRole('status')).toHaveText('Acertou! Você ganhou 1 ponto.')
  await blitz.getByRole('button', { name: 'Próxima rodada' }).click()
  await blitz.getByRole('button', { name: 'Já cheguei' }).click()
  await expect(blitz.getByRole('status')).toHaveText('Resposta correta: Estou a caminho.')
  await blitz.getByRole('button', { name: 'Próxima rodada' }).click()
  await blitz.getByRole('button', { name: 'Até logo' }).click()
  const resultButton = blitz.getByRole('button', { name: 'Ver resultado' })
  const buttonOffset = (button: Locator) => button.evaluate(el => el.getBoundingClientRect().top + window.scrollY)
  const before = await buttonOffset(resultButton)
  await resultButton.click()
  expect(Math.abs(await buttonOffset(blitz.getByRole('button', { name: 'Jogar de novo' })) - before)).toBeLessThan(2)
  await expect(blitz.getByText('Você acertou 2 de 3.')).toBeVisible()
  await expect(blitz.getByRole('link', { name: 'Abrir o Blitz' })).toHaveAttribute('href', '/blitz')
  await blitz.getByRole('button', { name: 'Jogar de novo' }).click()
  await expect(blitz.getByText('0 pontos')).toBeVisible()
  await expect(blitz.locator('[tabindex="-1"]')).toBeFocused()
})
