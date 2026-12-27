// Local only. Run against a production preview connected to demo-chaion.
import { chromium, expect } from '@playwright/test'
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { randomUUID } from 'node:crypto'

process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
const db = getFirestore(initializeApp({ projectId: 'demo-chaion' }))
const id = 'qa-' + randomUUID()
const product = db.doc('products/' + id)
const browser = await chromium.launch()
const baseURL = 'http://localhost:4173'
const key = 'chai-on:cart:v1'
try {
  await product.create({
    name: 'Test Mint Chai', price: 123, isActive: true, isAvailable: true, sortOrder: 90,
  })
  const context = await browser.newContext({ baseURL })
  const page = await context.newPage()
  await page.goto('/menu')
  const card = page.locator('article').filter({ hasText: 'Test Mint Chai' })
  const add = card.getByRole('button', { name: /^Add/ })
  await add.click()
  await card.getByText('Extra', { exact: true }).click()
  await card.getByText('Strong', { exact: true }).click()
  await add.click()
  await add.click()
  await page.goto('/cart')
  const lines = page.locator('section[aria-label="Cart contents"] li')
  await expect(lines).toHaveCount(2)
  await lines.last().getByRole('button', { name: /Increase/ }).click()
  await page.goto('/checkout')
  await page.fill('#deliveryInstructions', 'Meet at the lift')
  await page.reload()
  await expect(page.locator('#deliveryInstructions')).toHaveValue('Meet at the lift')
  await page.goto('/cart')
  await expect(lines.last()).toContainText(/Extra Sugar.*Strong/)
  const state = await context.storageState()
  await context.close()

  const next = await browser.newPage({ baseURL, storageState: state })
  await product.update({ price: 150, name: 'Updated Mint Chai' })
  await next.goto('/cart')
  const restored = next.locator('section[aria-label="Cart contents"] li')
  await expect(restored).toHaveCount(2)
  await expect(restored.last()).toContainText('Updated Mint Chai')
  await expect(restored.last()).toContainText('Rs 450')
  await restored.first().getByText('Remove').click()
  await expect(restored).toHaveCount(1)
  await next.goto('/checkout')
  await expect(next.locator('aside')).toContainText('Updated Mint Chai')
  await expect(next.locator('aside')).toContainText('Rs 450')
  await product.update({ isAvailable: false })
  await expect(next.getByText('Nothing to check out yet')).toBeVisible()
  await next.evaluate(k => localStorage.setItem(k, '{bad'), key)
  await next.goto('/cart')
  await expect(next.getByText(/Your cart is empty/).first()).toBeVisible()
  console.log('PASS custom variants, merge, quantity, draft, refresh, reopen, price, removal, checkout, sold out, malformed storage')
} finally {
  await browser.close()
  await product.delete()
  await db.terminate()
}
