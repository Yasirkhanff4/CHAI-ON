// Requires the loopback Auth, Firestore and Wrangler emulators. Never points at deployed services.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { order } from './fixture.mjs'

process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
const db = getFirestore(initializeApp({ projectId: 'demo-chaion' }))
const store = db.doc('settings/store')
const tag = randomUUID()
const refs = order(20).items.map(line => db.doc('products/' + tag + line.productId))
const settings = { isOrderingOpen: true, openingTime: '00:00', closingTime: '00:00', minimumOrder: 0, deliveryCharge: 0 }
let original
async function login(email = false) {
  const response = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ returnSecureToken: true,
      ...(email ? {email: randomUUID() + '@example.test', password: randomUUID()} : {}) }),
  })
  const user = await response.json()
  assert.ok(user.idToken)
  return user
}
function make(count) {
  const input = order(count)
  input.items.forEach(line => { line.productId = tag + line.productId })
  return input
}
async function send(user, body, status) {
  const start = performance.now()
  const response = await fetch('http://127.0.0.1:8787/api/orders', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:4173',
      Authorization: 'Bearer ' + user.idToken }, body: JSON.stringify(body),
  })
  const result = await response.json()
  if (status === undefined) assert.ok([200,201].includes(response.status),result.code)
  else assert.equal(response.status, status, result.code)
  if (status === 201) console.log('lines', body.items.length, 'wall ms', Math.round(performance.now()-start))
  return result
}
before(async () => {
  original = (await store.get()).data()
  await store.set(settings)
  await Promise.all(refs.map((ref,i) => ref.create({
    name: 'Custom Test Chai ' + i, isActive: true, isAvailable: true, price: 100 + i,
  })))
})
after(async () => {
  if (original) await store.set(original)
  else await store.delete()
  await Promise.all(refs.map(ref => ref.delete()))
  await db.terminate()
})

test('guest and signed-in orders, realistic sizes, changed payload and lost response recovery', async () => {
  const guest = await login(), account = await login(true)
  for (const count of [1,3,5,10,20]) {
    const input = make(count)
    const user = count === 1 ? account : guest
    const result = await send(user, input, 201)
    assert.equal(result.order.total, input.expectedTotal)
    assert.equal(result.order.customerId, user.localId)
    assert.equal(result.order.items.length, count)
    const saved = (await db.doc('orders/' + result.order.orderNumber).get()).data()
    assert.equal(saved.paymentStatus, 'UNPAID')
    assert.equal(saved.orderStatus, 'NEW')
    assert.ok(saved.createdAt.toDate())
    assert.equal((await send(user, input, 200)).order.orderNumber, result.order.orderNumber)
    if (count === 1) {
      assert.notEqual((await send(guest,input,201)).order.orderNumber, result.order.orderNumber)
      input.details.floor = '5'
      assert.equal((await send(account,input,409)).code,'KEY_CONFLICT')
    }
  }
})
test('concurrent same-key writes commit once', async () => {
  const user = await login(), input = make(3)
  await Promise.all([send(user,input,undefined),send(user,input,undefined)]).then(results => {
    assert.equal(results[0].order.orderNumber, results[1].order.orderNumber)
    assert.notEqual(results[0].replayed, results[1].replayed)
  })
  assert.equal((await db.collection('orders').where('customerId','==',user.localId).get()).size,1)
})
test('price, delivery, stock, paused ordering, minimum, customization and rate checks', async () => {
  const user = await login(), input = make(1)
  const example = refs[0]
  await example.update({price: 155})
  assert.equal((await send(user,input,409)).quote.total,310)
  await store.update({deliveryCharge: 50})
  assert.equal((await send(user,input,409)).quote.total,360)
  await store.update({minimumOrder: 500})
  assert.equal((await send(user,input,409)).code,'MINIMUM')
  await store.update({isOrderingOpen:false})
  assert.equal((await send(user,input,409)).code,'CLOSED')
  await store.set(settings)
  await example.update({isAvailable:false})
  assert.equal((await send(user,input,409)).code,'UNAVAILABLE')
  await example.update({price:100,isAvailable:true})
  input.items.push({...input.items[0], sugar:'extra'})
  input.expectedPrices.push(100)
  input.expectedTotal = 400
  assert.equal((await send(user,input,201)).order.items.length,2)
  for (let i=0;i<6;i++) await send(user,make(1),201)
  assert.equal((await send(user,make(1),429)).code,'LIMITED')
})
