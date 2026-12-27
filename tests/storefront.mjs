// Run with node tests/storefront.mjs [chromium|chrome|msedge|firefox|webkit] against a local Vite preview.
import { strict as assert } from 'node:assert'
import { chromium, firefox, webkit, expect } from '@playwright/test'

const channel = process.argv[2]
const engine = channel === 'firefox' ? firefox : channel === 'webkit' ? webkit : chromium
const browser = await engine.launch(engine === chromium ? { channel } : {})
try {
  const page = await browser.newPage({
    baseURL: process.env.LOCAL_PREVIEW === 'storage' ? 'http://localhost:4175' : 'http://localhost:4173',
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  })
  const errors = []
  const photos = []
  page.on('request', request => {
    if (/\/images\/doodh-patti(?:-\d+\.avif|\.jpg)$/.test(request.url())) photos.push(request.url())
  })
  page.on('pageerror', error => errors.push(error.message.split('?')[0]))
  page.setDefaultTimeout(10000)
  await page.goto('/')
  const drawer = page.getByLabel('Open navigation menu')
  await drawer.click()
  await page.keyboard.press('Escape')
  await expect(drawer).toBeFocused()
  const offer = new URL(await page.getByRole('link', { name: /Claim on WhatsApp/ }).getAttribute('href'))
  assert.equal(offer.origin + offer.pathname, 'https://wa.me/923091104343')
  assert.match(offer.searchParams.get('text'), /first cup free/)
  await expect(page.locator('a[href="tel:+923091104343"]').first()).toBeVisible()
  await expect(page.locator('a[href^="https://www.google.com/maps"]').first()).toHaveAttribute('href', /G-11/)
  const resources = await page.evaluate(() => performance.getEntriesByType('resource').map(r => r.name))
  const hero = page.locator('main picture img').first()
  await hero.evaluate(image => image.decode())
  const selected = await hero.evaluate(image => image.currentSrc)
  assert.deepEqual(photos, [selected])
  console.log('Hero fetched once', new URL(selected).pathname)
  assert(!resources.some(url => /Admin.*\.js|apis\.google\.com/.test(url)))
  await page.getByText('Browse the menu', { exact: true }).click()
  const tab = page.getByRole('tab', { name: /Chai/ })
  await tab.press('ArrowRight')
  await expect(page.getByRole('tab', { name: /Coffee/ })).toBeFocused()
  await page.keyboard.press('End')
  await expect(page.getByRole('tab', { name: /Combos/ })).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Home')
  const card = page.getByRole('article').first()
  await card.getByText('Extra', { exact: true }).click()
  await expect(card.locator('input[value=extra]')).toBeChecked()
  await card.getByText('Strong', { exact: true }).click()
  await expect(card.locator('input[value=strong]')).toBeChecked()
  const inc = card.getByRole('button', { name: /Increase/ })
  await expect(card.getByRole('button', { name: /Decrease/ })).toBeDisabled()
  for (let n = 1; n < 20; n++) await inc.click()
  await expect(inc).toBeDisabled()
  await card.getByRole('button', { name: /^Add/ }).click()
  await page.getByRole('link', { name: /View cart/ }).click()
  await page.reload()
  await expect(page.getByText(/Extra Sugar.*Strong/)).toBeVisible()
  const trigger = page.locator('aside').getByRole('button', { name: /Order on WhatsApp/ })
  await trigger.click()
  await expect(page.locator('#wa-order-name')).toBeFocused()
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab')
    assert(await page.getByRole('dialog').evaluate(el => el.contains(document.activeElement)))
  }
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await page.goBack()
  await expect(tab).toBeVisible()
  await page.goForward()
  await expect(trigger).toBeVisible()
  assert.deepEqual(errors, [])
  console.log(browser.version(), 'PASS navigation, links, assets, options, limits, persistence, keyboard')
} finally {
  await browser.close()
}
