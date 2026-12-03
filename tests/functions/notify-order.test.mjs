import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'

const ORDER_NUMBER = 'CO-123456-ABCD'
const UID = 'customer-uid'
const nodeRequire = createRequire(import.meta.url)

function makeRequest({ method = 'POST', token = 'valid-token', body } = {}) {
  const headers = {}

  if (token) headers.authorization = `Bearer ${token}`

  return {
    method,
    headers,
    body: body ?? JSON.stringify({ orderNumber: ORDER_NUMBER }),
  }
}

function makeResponse() {
  const response = {
    statusCode: 200,
    headers: {},
    body: '',
    headersSent: false,
    writableEnded: false,
    setHeader(name, value) {
      response.headers[name.toLowerCase()] = value
    },
    end(chunk = '') {
      response.body += chunk
      response.writableEnded = true
    },
  }

  return response
}

function subscription(id) {
  return {
    id,
    endpoint: `https://push.example/${id}`,
    keys: { p256dh: 'test-p256dh', auth: 'test-auth' },
  }
}

function makeDependencies(overrides = {}) {
  return {
    prepare() {},
    verifyToken: async () => ({ uid: UID }),
    claimOrder: async () => ({ orderNumber: ORDER_NUMBER, total: 480, itemCount: 2 }),
    getSubscriptions: async () => [],
    sendPush: async () => {},
    deleteSubscription: async () => {},
    ...overrides,
  }
}

function freshOrder(overrides = {}) {
  return {
    customerId: UID,
    orderNumber: ORDER_NUMBER,
    total: 480,
    itemCount: 2,
    createdAt: { toMillis: () => Date.now() },
    ...overrides,
  }
}

test('function module imports under plain Node', async () => {
  const module = await import('../../api/notify-order.ts')

  assert.equal(typeof module.default, 'function')
  assert.equal(typeof module.createNotifyOrderHandler, 'function')
  assert.equal(typeof module.evaluateOrderForPush, 'function')
})

test('the loaded function graph has no auth, jwks-rsa or jose modules', () => {
  // Vercel's compiled function is CommonJS. Loading it through require() here
  // exercises the same module graph, then proves the auth SDK was never pulled
  // in. firebase-admin/app is present, so a broken scan cannot pass silently.
  nodeRequire('../../api/notify-order.ts')

  const loadedPaths = [
    ...Object.keys(nodeRequire.cache),
    ...(Array.isArray(process.moduleLoadList) ? process.moduleLoadList : []),
  ].map((entry) => entry.replaceAll('\\', '/'))

  assert.ok(
    loadedPaths.some((entry) => entry.includes('firebase-admin')),
    'expected the function dependency graph to be loaded',
  )

  const forbidden = loadedPaths.filter((entry) =>
    /jwks-rsa|\/jose\/|firebase-admin\/lib\/auth|firebase-admin\/auth/.test(entry),
  )

  assert.deepEqual(forbidden, [])
})

test('a non-200 Google lookup is treated as an invalid token', async () => {
  const { lookupFirebaseUid } = await import('../../api/notify-order.ts')

  const originalFetch = globalThis.fetch
  const calls = []

  try {
    globalThis.fetch = async (url, init) => {
      calls.push({ url, init })
      return new Response(JSON.stringify({ error: { message: 'INVALID_ID_TOKEN' } }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    assert.equal(await lookupFirebaseUid('web-api-key', 'bad-token'), null)
    assert.equal(calls.length, 1)
    assert.match(String(calls[0].url), /accounts:lookup\?key=web-api-key$/)
    assert.equal(calls[0].init.method, 'POST')
    assert.deepEqual(JSON.parse(calls[0].init.body), { idToken: 'bad-token' })
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('a successful Google lookup returns users[0].localId', async () => {
  const { lookupFirebaseUid } = await import('../../api/notify-order.ts')

  const originalFetch = globalThis.fetch

  try {
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ users: [{ localId: 'google-uid' }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })

    assert.equal(await lookupFirebaseUid('web-api-key', 'good-token'), 'google-uid')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('invalid token returns 200 with no action', async () => {
  const { createNotifyOrderHandler } = await import('../../api/notify-order.ts')

  let claimed = false
  let sent = false

  const handler = createNotifyOrderHandler(
    makeDependencies({
      verifyToken: async () => {
        throw new Error('invalid id token')
      },
      claimOrder: async () => {
        claimed = true
        return null
      },
      getSubscriptions: async () => {
        sent = true
        return []
      },
    }),
  )

  const response = makeResponse()
  await handler(makeRequest(), response)

  assert.equal(response.statusCode, 200)
  assert.deepEqual(JSON.parse(response.body), {})
  assert.equal(claimed, false)
  assert.equal(sent, false)
})

test('an order older than five minutes is skipped', async () => {
  const { createNotifyOrderHandler, evaluateOrderForPush } = await import(
    '../../api/notify-order.ts'
  )

  const now = Date.now()
  const staleOrder = freshOrder({
    createdAt: { toMillis: () => now - 5 * 60 * 1000 - 1 },
  })

  assert.equal(evaluateOrderForPush(staleOrder, ORDER_NUMBER, UID, now), null)

  let sends = 0
  const handler = createNotifyOrderHandler(
    makeDependencies({
      claimOrder: async (orderNumber, uid) =>
        evaluateOrderForPush(staleOrder, orderNumber, uid, now),
      getSubscriptions: async () => [subscription('admin-1')],
      sendPush: async () => {
        sends += 1
      },
    }),
  )

  const response = makeResponse()
  await handler(makeRequest(), response)

  assert.equal(response.statusCode, 200)
  assert.equal(sends, 0)
})

test('a second call for the same order does not send twice', async () => {
  const { createNotifyOrderHandler, evaluateOrderForPush } = await import(
    '../../api/notify-order.ts'
  )

  let order = freshOrder()
  let sends = 0

  const handler = createNotifyOrderHandler(
    makeDependencies({
      claimOrder: async (orderNumber, uid) => {
        const eligible = evaluateOrderForPush(order, orderNumber, uid, Date.now())
        if (!eligible) return null

        order = { ...order, pushSentAt: { toMillis: () => Date.now() } }
        return eligible
      },
      getSubscriptions: async () => [subscription('admin-1')],
      sendPush: async () => {
        sends += 1
      },
    }),
  )

  const first = makeResponse()
  await handler(makeRequest(), first)
  const second = makeResponse()
  await handler(makeRequest(), second)

  assert.equal(first.statusCode, 200)
  assert.equal(second.statusCode, 200)
  assert.equal(sends, 1)
})

test('subscriptions that return 404 or 410 are deleted', async () => {
  const { createNotifyOrderHandler } = await import('../../api/notify-order.ts')

  const deleted = []
  let delivered = 0

  const handler = createNotifyOrderHandler(
    makeDependencies({
      getSubscriptions: async () => [
        subscription('gone'),
        subscription('expired'),
        subscription('healthy'),
      ],
      sendPush: async (entry) => {
        if (entry.id === 'gone') {
          throw Object.assign(new Error('subscription gone'), { statusCode: 404 })
        }
        if (entry.id === 'expired') {
          throw Object.assign(new Error('subscription expired'), { statusCode: 410 })
        }
        delivered += 1
      },
      deleteSubscription: async (entry) => {
        deleted.push(entry.id)
      },
    }),
  )

  const response = makeResponse()
  await handler(makeRequest(), response)

  assert.equal(response.statusCode, 200)
  assert.equal(delivered, 1)
  assert.deepEqual(deleted.sort(), ['expired', 'gone'])
})

test('unexpected errors return 500 notify_failed and log only the message', async () => {
  const { createNotifyOrderHandler } = await import('../../api/notify-order.ts')

  const logs = []
  const originalConsoleError = console.error
  console.error = (...args) => {
    logs.push(args)
  }

  try {
    const handler = createNotifyOrderHandler(
      makeDependencies({
        claimOrder: async () => {
          throw new Error('database unavailable')
        },
      }),
    )

    const response = makeResponse()
    await handler(makeRequest(), response)

    assert.equal(response.statusCode, 500)
    assert.deepEqual(JSON.parse(response.body), { error: 'notify_failed' })
  } finally {
    console.error = originalConsoleError
  }

  assert.equal(logs.length, 1)
  assert.equal(logs[0].length, 2)
  assert.match(String(logs[0][1]), /database unavailable/)
})
