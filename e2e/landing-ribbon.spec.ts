import { expect, test, type Locator } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveClass(/kivora-landing-scroll/)
})

test('abrir e fechar respostas mantém as dimensões da hero', async ({ page, hasTouch }) => {
  const faq = page.locator('#faq')
  const firstSummary = await faq.locator('summary').first().elementHandle()
  if (hasTouch) {
    // Start a gesture on the native control before the observer loads the animated list.
    await firstSummary.dispatchEvent('pointerdown', { pointerId: 1, pointerType: 'touch', isPrimary: true })
  }
  await faq.evaluate(element => element.scrollIntoView({ block: 'start', behavior: 'instant' }))
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  const heroHeight = () => page.locator('[data-hero-art]').evaluate(element => element.getBoundingClientRect().height)
  const initialHeight = await heroHeight()
  const summaries = await faq.locator('summary').all()
  const activate = async (summary: Locator) => {
    await summary.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
    if (hasTouch) await summary.tap()
    else await summary.click()
  }

  for (const summary of summaries) {
    await activate(summary)
    await expect(summary.locator('..')).toHaveAttribute('open', '')
    await expect.poll(heroHeight).toBe(initialHeight)
  }
  for (const summary of summaries.reverse()) {
    await activate(summary)
    await expect(summary.locator('..')).not.toHaveAttribute('open')
    await expect.poll(heroHeight).toBe(initialHeight)
  }
  if (hasTouch) {
    const sameControl = () => firstSummary.evaluate(element => element === document.querySelector('#faq summary'))
    expect(await sameControl()).toBe(true)
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      window.scrollTo({ top: 0, behavior: 'instant' })
    })
    await expect.poll(sameControl).toBe(false)
  }
})
