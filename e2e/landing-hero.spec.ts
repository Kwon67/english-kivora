import { expect, test, type Page } from '@playwright/test'
import { assertNoHorizontalOverflow } from './support/layout'

const headline = 'Seu inglês. Um mundo mais aberto.'

function primaryLink(page: Page) {
  return page.locator('[data-hero-copy]').getByRole('link', { name: 'Começar grátis', exact: true })
}

async function checkHeading(page: Page) {
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toHaveCount(1)
  await expect(title).toHaveAccessibleName(headline)
  await expect(title.locator('em')).toHaveText('mais aberto.')
  return title
}

test('a ilustração mantém a escala desde o primeiro quadro', async ({ page }) => {
  await page.addInitScript(() => {
    const sample = () => {
      const art = document.querySelector('[data-hero-art]')
      if (art) {
        const transform = getComputedStyle(art).transform
        const matrix = transform === 'none' ? new DOMMatrix() : new DOMMatrix(transform)
        if (matrix.a !== 1 || matrix.d !== 1) art.setAttribute('data-scaled', '')
      }
      if (performance.now() < 3500) requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  await page.goto('/')
  await expect(page.getByText('Is this seat taken?')).toBeVisible()
  await page.waitForFunction(() => performance.now() >= 3500)
  await expect(page.locator('[data-hero-art][data-scaled]')).toHaveCount(0)
  await assertNoHorizontalOverflow(page, 'hero')
})

for (const activation of ['click', 'Enter', 'Space'] as const) {
  test(`o flashcard alterna entre inglês e português com ${activation}`, async ({ page, hasTouch }) => {
    await page.goto('/')
    const card = page.getByRole('button', { name: 'Revelar tradução' })
    await expect(card).toHaveAccessibleDescription('Is this seat taken?')
    await expect(card.getByText('Este lugar está ocupado?')).toHaveCount(0)
    if (activation === 'click') {
      if (hasTouch) await card.tap()
      else await card.click()
    } else {
      await card.focus()
      await card.press(activation)
    }
    const translated = page.getByRole('button', { name: 'Voltar ao inglês' })
    await expect(translated).toHaveAccessibleDescription('Este lugar está ocupado?')
    await expect(translated).toBeFocused()
    await translated.press('Enter')
    await expect(card).toHaveAccessibleDescription('Is this seat taken?')
  })
}

test('movimento reduzido revela a tradução sem animação', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const card = page.getByRole('button', { name: 'Revelar tradução' })
  const samples = await card.evaluate(async (button: HTMLButtonElement) => {
    const frames = []
    button.click()
    const start = performance.now()
    do {
      await new Promise(requestAnimationFrame)
      const { opacity, transform } = getComputedStyle(button.parentElement!)
      frames.push({ opacity: Number(opacity), transform })
    } while (performance.now() - start < 500)
    return frames
  })
  expect(samples.every(frame => frame.opacity === 1)).toBe(true)
  expect(samples.every(frame => frame.transform === 'none')).toBe(true)
  await expect(page.getByRole('button', { name: 'Voltar ao inglês' })).toHaveAccessibleDescription('Este lugar está ocupado?')
})

test('o cadastro do cabeçalho aparece quando o da hero sai da tela no desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const signup = page.locator('header a[href="/register"]')
  await expect(signup).toBeHidden()
  await page.locator('#pricing-title').scrollIntoViewIfNeeded()
  await expect(signup).toBeInViewport()
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect(signup).toBeHidden()
})

test('o cabeçalho do celular mantém logo e Menu durante a rolagem', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Navegação principal' })
  const menu = nav.getByRole('button', { name: 'Abrir menu' })
  const signup = nav.locator('a[href="/register"]')

  await expect(nav.getByRole('link', { name: 'Kivora English, início' })).toBeVisible()
  await expect(menu).toHaveText('Menu')
  await expect(signup).toBeHidden()
  await page.locator('#practice-demo').scrollIntoViewIfNeeded()
  await expect(menu).toBeInViewport()
  await expect(signup).toBeHidden()
  await menu.click()
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Começar grátis' })).toBeVisible()
})

test('a ilustração permanece estática ao voltar à hero', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveClass(/kivora-landing-scroll/)
  const art = page.locator('[data-hero-art]')
  await expect(art.locator('img')).toHaveAttribute('src', /hero-reading-girl\.svg/)
  await page.locator('#faq').scrollIntoViewIfNeeded()
  await art.scrollIntoViewIfNeeded()
  await expect(art).toHaveCSS('transform', 'none')
})

test('o CTA aceita o primeiro toque ou clique durante a entrada', async ({ page, hasTouch }) => {
  await page.goto('/', { waitUntil: 'commit' })
  const title = page.locator('#hero-title')
  const link = primaryLink(page)
  await expect(title).toHaveAccessibleName(headline)
  await expect(link).toHaveAttribute('href', '/register')
  const point = await link.evaluate(anchor => {
    const rect = anchor.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    return { x, y, hittable: anchor.contains(document.elementFromPoint(x, y)) }
  })
  expect(point.hittable).toBe(true)
  if (hasTouch) await page.touchscreen.tap(point.x, point.y)
  else await page.mouse.click(point.x, point.y)
  await expect(page).toHaveURL(/\/register$/)
})

test('Começar grátis respeita movimento reduzido ao abrir o cadastro', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    document.addEventListener('animationstart', event => {
      if (event.animationName.startsWith('kivora-auth-')) document.documentElement.dataset.authCurtain = event.animationName
    })
  })
  await page.goto('/')
  await primaryLink(page).click()
  await expect(page).toHaveURL(/\/register$/)
  await expect(page.locator('form').first()).toBeVisible()
  await page.waitForTimeout(500)
  await expect(page.locator('html')).not.toHaveAttribute('data-auth-curtain', /.+/)
})

test('cada linha cabe com a fonte de fallback e após carregar a fonte da página', async ({ page, isMobile }, testInfo) => {
  const fonts = Promise.withResolvers<void>()
  let requested = 0
  await page.route(/\.woff2(?:\?|$)/, async route => {
    requested++
    await fonts.promise
    await route.continue()
  })
  // Measure the actual text ranges without intentional headline transforms.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const title = await checkHeading(page)
  const emphasis = title.locator('em')
  await expect(emphasis).toHaveCSS('font-style', 'italic')
  const widths = isMobile ? [360, 375, 390, 402, 430] : [768, 834, 1440, 2560]
  const evidence = []
  try {
    await expect.poll(() => requested).toBeGreaterThan(0)
    for (const phase of ['fallback', 'loaded']) {
      if (phase === 'loaded') {
        fonts.resolve()
        await page.evaluate(() => document.fonts.ready.then(() => undefined))
      }
      for (const width of widths) {
        await page.setViewportSize({ width, height: isMobile ? 844 : 900 })
        const layout = await title.evaluate(element => {
          const range = document.createRange()
          range.selectNodeContents(element)
          return Array.from(range.getClientRects(), rect => ({ left: rect.left, right: rect.right }))
        })
        for (const line of layout) {
          expect(line.left).toBeGreaterThanOrEqual(-1)
          expect(line.right).toBeLessThanOrEqual(width + 1)
        }
        evidence.push({ phase, width, layout })
      }
    }
  } finally {
    fonts.resolve()
    await testInfo.attach('geometria-das-linhas', { body: JSON.stringify(evidence), contentType: 'application/json' })
  }
})

test.describe('HTML inicial', () => {
  test.use({ javaScriptEnabled: false })
  test('uma única frase e o cadastro funcionam sem JavaScript', async ({ page }) => {
    await page.goto('/')
    const title = await checkHeading(page)
    await expect(title).toBeVisible()
    await expect(title).toHaveCSS('opacity', '1')
    await expect(title).toHaveCSS('transform', 'none')
    await primaryLink(page).click()
    await expect(page).toHaveURL(/\/register$/)
  })
})

test('a ilustração acompanha a página no histórico de navegação', async ({ page }) => {
  await page.goto('/')
  const art = page.locator('[data-hero-art] img')
  await expect(art).toBeVisible()
  await primaryLink(page).click()
  await expect(page).toHaveURL(/\/register$/)
  await expect(art).toHaveCount(0)
  await page.goBack()
  await expect(art).toBeVisible()
  await checkHeading(page)
})

test('o título aparece estático com movimento reduzido', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const title = await checkHeading(page)
  await expect(page.locator('script[data-hero-reveal]')).toHaveCount(0)
  await expect(title).toHaveCSS('opacity', '1')
  await expect(title).toHaveCSS('transform', 'none')
})

test('o título fica legível quando os chunks falham', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.route('**/_next/static/**/*.js', route => route.abort())
  await page.goto('/')
  const title = await checkHeading(page)
  await expect(page.locator('script[data-hero-reveal]')).toHaveCount(0, { timeout: 3000 })
  await expect(title).toHaveCSS('opacity', '1')
  await expect(title).toHaveCSS('transform', 'none')
})

test('a entrada mantém o título legível antes e depois da hidratação', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const chunks = Promise.withResolvers<void>()
  await page.route('**/_next/static/**/*.js', async route => {
    await chunks.promise
    await route.continue()
  })
  try {
    await page.goto('/', { waitUntil: 'commit' })
    await expect(await checkHeading(page)).toHaveCSS('opacity', '1')
  } finally { chunks.resolve() }
  await expect(page.locator('html')).toHaveClass(/kivora-landing-scroll/)
  await expect(page.locator('#hero-title')).toHaveCSS('transform', 'none')
  await expect(page.locator('[data-hero-art]')).toHaveCSS('opacity', '1')
})

test('ouvir a frase carrega o áudio sob demanda e mantém a face do flashcard', async ({ page }) => {
  const requests: string[] = []
  page.on('request', request => {
    if (request.url().endsWith('/brand/is-this-seat-taken-siren.mp3')) requests.push(request.url())
  })
  await page.goto('/')
  const listen = page.getByRole('button', { name: 'Ouvir frase' })
  const player = page.locator('#revisoes audio')
  await expect(listen).toBeVisible()
  expect(requests).toHaveLength(0)
  await listen.press('Enter')
  await expect.poll(() => player.evaluate(node => (node as HTMLAudioElement).ended)).toBe(true)
  expect(requests.length).toBeGreaterThan(0)
  await expect(listen).toBeVisible()
  await expect(page.getByRole('button', { name: 'Revelar tradução' })).toHaveAccessibleDescription('Is this seat taken?')
})

test('atalhos abrem o exercício indicado, inclusive em visitas diretas', async ({ page }) => {
  await page.goto('/#practice-recall')
  const recall = page.getByRole('button', { name: 'Relembrar', exact: true })
  await expect(recall).toHaveAttribute('aria-pressed', 'true')
  const index = page.getByRole('navigation', { name: 'Percorrer a jornada' })
  await index.getByRole('link', { name: 'Praticar', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Escolher', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('link', { name: 'Revisar palavras' }).click()
  await expect(recall).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Revelar significado' })).toBeInViewport()
})
