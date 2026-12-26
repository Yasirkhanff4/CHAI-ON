import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../../public/admin/sw.js', import.meta.url), 'utf8')
const origin = 'https://example.test'
const admin = origin + '/admin/orders'

function worker(windows) {
  const calls = []
  const handlers = {}
  const self = {
    location: { origin },
    clients: {
      matchAll: async () => windows,
      openWindow: async url => calls.push(url),
    },
    registration: { showNotification: async (...args) => calls.push(args) },
    addEventListener: (type, handler) => { handlers[type] = handler },
  }
  runInNewContext(source, { self, URL })
  return {
    calls,
    dispatch(type, event) {
      let pending
      handlers[type]({ ...event, waitUntil(promise) { pending = promise } })
      return pending
    },
  }
}

test('a focused admin receives live updates without a duplicate system alert', async () => {
  const sw = worker([{ url: admin, focused: true, visibilityState: 'visible' }])
  await sw.dispatch('push', {})
  assert.equal(sw.calls.length, 0)
})

test('background alert keeps the order link and ignores focused customer pages', async () => {
  const sw = worker([
    { url: admin, focused: false, visibilityState: 'hidden' },
    { url: origin + '/cart', focused: true, visibilityState: 'visible' },
  ])
  const url = admin + '/EXAMPLE'
  await sw.dispatch('push', { data: { json: () => ({ title: 'Order', url }) } })
  assert.equal(sw.calls[0][0], 'Order')
  assert.equal(sw.calls[0][1].data.url, url)
  assert.equal(sw.calls[0][1].tag, 'new-order')
})

test('notification click closes the alert and focuses the existing admin window', async () => {
  const events = []
  const sw = worker([{ url: admin, navigate: url => events.push(url), focus: () => events.push('focus') }])
  await sw.dispatch('notificationclick', { notification: {
    close: () => events.push('close'), data: { url: '/admin/orders/EXAMPLE' },
  } })
  assert.deepEqual(events, ['close', admin + '/EXAMPLE', 'focus'])
  assert.equal(sw.calls.length, 0)
})

test('untrusted notification destinations fall back to the admin order list', async () => {
  const sw = worker([])
  for (const url of ['/checkout', 'https://other.invalid/admin/']) {
    await sw.dispatch('notificationclick', { notification: { close() {}, data: { url } } })
  }
  assert.deepEqual(sw.calls, [admin, admin])
})
