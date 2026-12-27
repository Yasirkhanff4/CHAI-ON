// Run with node tests/catalog.mjs against the seeded demo-chaion preview.
// Only local emulator documents are changed. Restore their flags after the test.
import { chromium, expect } from '@playwright/test'
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { categoryForProduct } from '../src/data/menu.ts'

process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
const db = getFirestore(initializeApp({ projectId: 'demo-chaion' }))
const browser = await chromium.launch()
const baseURL = 'http://localhost:4173'
const page = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } })
const tabs = page.getByRole('tab')
const selected = page.getByRole('tab', { selected: true })
const cards = page.getByRole('article')
const changes = new Map()

async function stock(docs, available) {
  const batch = db.batch()
  for (const doc of docs) {
    changes.set(doc.ref.path, doc)
    batch.update(doc.ref, { isAvailable: available })
  }
  await batch.commit()
}

try {
  const { docs } = await db.collection('products').where('isActive', '==', true).get()
  const products = docs.filter(doc => doc.get('isAvailable'))
  const coffee = products.filter(doc => categoryForProduct(doc.data()) === 'Coffee')
  const chai = products.filter(doc => categoryForProduct(doc.data()) === 'Chai')
  expect(coffee.length).toBeGreaterThan(0)
  expect(chai.length).toBeGreaterThan(0)
  await page.goto('/menu')
  await page.getByRole('tab', { name: /Coffee/ }).click()
  await stock(coffee, false)
  await expect(selected).toHaveText('Chai' + chai.length)
  await expect(page.getByRole('tab', { name: /Coffee/ })).toHaveCount(0)
  await stock(coffee, true)
  await expect(page.getByRole('tab', { name: /Coffee/ })).toBeVisible()
  await expect(selected).toHaveText('Chai' + chai.length)

  await stock(products, false)
  await expect(tabs).toHaveCount(0)
  await expect(cards).toHaveCount(0)
  await expect(page.getByText(/Nothing is available/)).toBeVisible()
  await stock([coffee[0]], true)
  await expect(tabs).toHaveText(['Coffee1'])
  await expect(cards).toHaveCount(1)
  await expect(cards.first()).toContainText(coffee[0].get('name'))
  // Catch transient demo cards/counts too, even if the final UI is correct.
  await page.addInitScript(() => {
    window.catalogStates = []
    new MutationObserver(() => {
      const counts = [...document.querySelectorAll('[role=tab]')].map(tab => tab.textContent)
      const articles = document.querySelectorAll('article').length
      if (articles > 1 || counts.some(count => count !== 'Coffee1')) {
        window.catalogStates.push({ articles, counts })
      }
    }).observe(document, { childList: true, subtree: true })
  })
  await page.reload()
  await expect(tabs).toHaveText(['Coffee1'])
  expect(await page.evaluate(() => window.catalogStates)).toEqual([])
  await page.goto('/')
  await page.locator('#menu-preview').scrollIntoViewIfNeeded()
  await expect(cards).toHaveCount(1)
  await expect(cards.first()).toContainText(coffee[0].get('name'))
  expect(await page.evaluate(() => window.catalogStates)).toEqual([])
  await stock([coffee[0]], false)
  await expect(page.getByText(/Nothing is available/)).toBeVisible()
  await expect(cards).toHaveCount(0)
  console.log('PASS selected category, restock, empty, single product, refresh and home updates')
} finally {
  try {
    if (changes.size) await stock([...changes.values()], true)
  } finally {
    await browser.close()
    await db.terminate()
  }
}
