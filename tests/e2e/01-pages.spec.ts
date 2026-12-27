import { expect, test } from '@playwright/test'
import { expectNoBrokenImages, expectNoConsoleErrors, watchConsole } from './helpers'

const PAGES = [
  { path: '/', heading: /fresh chai, delivered to your office/i },
  { path: '/menu', heading: /what would you like/i },
  { path: '/contact', heading: /get in touch/i },
  { path: '/track', heading: /Where is your chai/i },
]

for (const target of PAGES) {
  test(`loads ${target.path} cleanly`, async ({ page }) => {
    const errors = watchConsole(page)

    const response = await page.goto(target.path, { waitUntil: 'domcontentloaded' })
    expect(response?.status(), `${target.path} responded ${response?.status()}`).toBeLessThan(400)

    await expect(page.locator('h1').first()).toBeVisible()
    await expect(page.locator('body')).toContainText(target.heading)

    await expectNoBrokenImages(page)
    await expectNoConsoleErrors(errors, target.path)
  })
}
