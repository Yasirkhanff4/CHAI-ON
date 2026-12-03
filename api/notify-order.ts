import type { IncomingMessage, ServerResponse } from 'node:http'
import { cert, getApps, initializeApp } from 'firebase-admin/app'
import type { App, ServiceAccount } from 'firebase-admin/app'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { sendNotification, setVapidDetails } from 'web-push'

/**
 * Vercel Node function: notify every subscribed admin about one new order.
 *
 * The call comes from the customer's browser right after checkout. It is
 * authenticated with the customer's Firebase ID token, and the order must
 * belong to that account, be under five minutes old and not have been pushed
 * before. Invalid, stale or already-sent orders are acknowledged silently so
 * the endpoint cannot be used to probe orders.
 */

const MAX_BODY_BYTES = 1024
const MAX_ORDER_AGE_MS = 5 * 60 * 1000
const CLOCK_SKEW_MS = 60 * 1000
const TOKEN_LOOKUP_TIMEOUT_MS = 5000
const FIREBASE_LOOKUP_URL = 'https://identitytoolkit.googleapis.com/v1/accounts:lookup'
const ORDER_NUMBER_PATTERN = /^CO-[0-9]{6}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/

/** Explicitly use the Vercel Node.js runtime (the default, stated for clarity). */
export const config = { runtime: 'nodejs' }

type ApiRequest = IncomingMessage & { body?: unknown }

export type PushOrder = {
  orderNumber: string
  total: number
  itemCount: number
}

export type PushSubscriptionRecord = {
  id: string
  endpoint: string
  keys: {
    p256dh: string
    auth: string
  }
}

/**
 * Small seam used by the tests. Production code supplies Firebase and
 * web-push; tests supply in-memory equivalents without touching credentials.
 */
export type NotifyOrderDependencies = {
  prepare: () => void
  verifyToken: (token: string) => Promise<{ uid: string }>
  claimOrder: (orderNumber: string, uid: string) => Promise<PushOrder | null>
  getSubscriptions: () => Promise<PushSubscriptionRecord[]>
  sendPush: (subscription: PushSubscriptionRecord, message: string) => Promise<void>
  deleteSubscription: (subscription: PushSubscriptionRecord) => Promise<void>
}

let adminApp: App | null = null
let vapidReady = false

/**
 * Returns a handler that turns every unexpected failure into a JSON 500.
 * Only the error message is logged; credentials, tokens and request bodies
 * never reach the log.
 */
export function createNotifyOrderHandler(dependencies: NotifyOrderDependencies) {
  return async function notifyOrderHandler(req: ApiRequest, res: ServerResponse): Promise<void> {
    try {
      await processNotifyOrder(req, res, dependencies)
    } catch (error) {
      console.error('[notify-order]', errorMessage(error))
      respondError(res)
    }
  }
}

export default createNotifyOrderHandler(createFirebaseDependencies())

async function processNotifyOrder(
  req: ApiRequest,
  res: ServerResponse,
  dependencies: NotifyOrderDependencies,
): Promise<void> {
  if (req.method !== 'POST') {
    respond(res, 405)
    return
  }

  const rawBody = await readBody(req)
  if (rawBody === null) {
    respond(res, 413)
    return
  }

  if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
    respond(res, 413)
    return
  }

  let payload: unknown
  try {
    payload = JSON.parse(rawBody)
  } catch {
    respond(res, 400)
    return
  }

  if (!payload || typeof payload !== 'object') {
    respond(res, 400)
    return
  }

  const requestedNumber = (payload as { orderNumber?: unknown }).orderNumber
  if (typeof requestedNumber !== 'string') {
    respond(res, 400)
    return
  }

  const orderNumber = requestedNumber.trim().toUpperCase()
  if (!ORDER_NUMBER_PATTERN.test(orderNumber)) {
    respond(res, 400)
    return
  }

  const token = bearerToken(req)
  if (!token) {
    respond(res, 200)
    return
  }

  let uid: string
  dependencies.prepare()
  try {
    const decoded = await dependencies.verifyToken(token)
    uid = decoded.uid
  } catch {
    respond(res, 200)
    return
  }

  const order = await dependencies.claimOrder(orderNumber, uid)
  if (!order) {
    respond(res, 200)
    return
  }

  await sendToAdmins(order, dependencies)
  respond(res, 200)
}

async function readBody(req: ApiRequest): Promise<string | null> {
  const contentLength = Number(req.headers['content-length'])
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) return null

  try {
    if (req.body !== undefined) {
      if (typeof req.body === 'string') return req.body
      if (Buffer.isBuffer(req.body)) return req.body.toString('utf8')
      return JSON.stringify(req.body)
    }
  } catch {
    // Malformed JSON: let the parser below turn this into a 400.
    return ''
  }

  const chunks: Buffer[] = []
  let total = 0

  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    total += buffer.length
    if (total > MAX_BODY_BYTES) return null
    chunks.push(buffer)
  }

  return Buffer.concat(chunks).toString('utf8')
}

function bearerToken(req: ApiRequest): string | null {
  const header = req.headers.authorization
  if (typeof header !== 'string') return null

  const match = header.match(/^Bearer\s+(.+)$/i)
  return match ? match[1].trim() : null
}

function createFirebaseDependencies(): NotifyOrderDependencies {
  return {
    prepare() {
      getAdminApp()
      configureWebPush()
      getFirebaseApiKey()
    },
    async verifyToken(token) {
      const uid = await lookupFirebaseUid(getFirebaseApiKey(), token)

      if (!uid) throw new Error('Invalid ID token.')
      return { uid }
    },
    claimOrder(orderNumber, uid) {
      return claimOrder(getAdminApp(), orderNumber, uid)
    },
    async getSubscriptions() {
      const snapshot = await getFirestore(getAdminApp())
        .collection('adminPushSubscriptions')
        .get()

      const subscriptions: PushSubscriptionRecord[] = []

      for (const entry of snapshot.docs) {
        const data = entry.data()
        const endpoint = data.endpoint
        const p256dh = data.keys?.p256dh
        const auth = data.keys?.auth

        if (
          typeof endpoint === 'string' &&
          typeof p256dh === 'string' &&
          typeof auth === 'string'
        ) {
          subscriptions.push({ id: entry.id, endpoint, keys: { p256dh, auth } })
        }
      }

      return subscriptions
    },
    async sendPush(subscription, message) {
      await sendNotification(
        { endpoint: subscription.endpoint, keys: subscription.keys },
        message,
        { TTL: 300 },
      )
    },
    async deleteSubscription(subscription) {
      await getFirestore(getAdminApp())
        .collection('adminPushSubscriptions')
        .doc(subscription.id)
        .delete()
    },
  }
}

function getAdminApp(): App {
  if (adminApp) return adminApp
  if (getApps().length > 0) {
    adminApp = getApps()[0]
    return adminApp
  }

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT
  if (!raw) throw new Error('Missing Firebase Admin configuration.')

  const serviceAccount = parseServiceAccount(raw)
  adminApp = initializeApp({
    credential: cert(serviceAccount),
    projectId: serviceAccount.projectId,
  })
  return adminApp
}

function parseServiceAccount(raw: string): Required<ServiceAccount> {
  let parsed: Record<string, unknown>

  try {
    parsed = JSON.parse(raw) as Record<string, unknown>
  } catch {
    // Do not let JSON.parse include a fragment of the service account in the
    // logged error message.
    throw new Error('Invalid Firebase Admin configuration.')
  }

  const projectId = parsed.project_id ?? parsed.projectId
  const clientEmail = parsed.client_email ?? parsed.clientEmail
  const privateKey = parsed.private_key ?? parsed.privateKey

  if (
    typeof projectId !== 'string' ||
    !projectId ||
    typeof clientEmail !== 'string' ||
    !clientEmail ||
    typeof privateKey !== 'string' ||
    !privateKey
  ) {
    throw new Error('Invalid Firebase Admin configuration.')
  }

  return { projectId, clientEmail, privateKey }
}

function getFirebaseApiKey(): string {
  const apiKey = process.env.VITE_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY
  if (!apiKey) throw new Error('Missing Firebase web API key.')
  return apiKey
}

/**
 * Verifies an ID token with Google's Identity Toolkit REST API.
 *
 * The Admin SDK's auth module is deliberately not imported: it loads jwks-rsa,
 * which require()s ESM-only jose, and Vercel's CommonJS function wrapper cannot
 * load that graph. A non-200 response or a missing localId is an invalid token.
 */
export async function lookupFirebaseUid(
  apiKey: string,
  idToken: string,
): Promise<string | null> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), TOKEN_LOOKUP_TIMEOUT_MS)

  try {
    const response = await fetch(
      `${FIREBASE_LOOKUP_URL}?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: controller.signal,
      },
    )

    if (response.status !== 200) return null

    const payload = (await response.json()) as {
      users?: Array<{ localId?: unknown }>
    }
    const localId = payload.users?.[0]?.localId

    return typeof localId === 'string' && localId ? localId : null
  } catch {
    return null
  } finally {
    clearTimeout(timeout)
  }
}

function configureWebPush(): void {
  if (vapidReady) return

  const subject = process.env.VAPID_SUBJECT
  const publicKey = process.env.VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY

  if (!subject || !publicKey || !privateKey) {
    throw new Error('Missing Web Push configuration.')
  }

  setVapidDetails(subject, publicKey, privateKey)
  vapidReady = true
}

async function claimOrder(app: App, orderNumber: string, uid: string): Promise<PushOrder | null> {
  const db = getFirestore(app)
  const orderRef = db.collection('orders').doc(orderNumber)

  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(orderRef)
    const order = evaluateOrderForPush(snapshot.data(), orderNumber, uid, Date.now())
    if (!order) return null

    transaction.update(orderRef, { pushSentAt: FieldValue.serverTimestamp() })
    return order
  })
}

/**
 * Pure eligibility rule shared by the Firestore transaction and tests.
 * Stale, foreign, already-pushed and malformed orders are ignored.
 */
export function evaluateOrderForPush(
  data: Record<string, unknown> | undefined,
  orderNumber: string,
  uid: string,
  now: number,
): PushOrder | null {
  if (!data) return null
  if (data.customerId !== uid) return null
  if (data.pushSentAt != null) return null

  const createdMs = timestampToMillis(data.createdAt)
  if (createdMs === null) return null

  const age = now - createdMs
  if (age > MAX_ORDER_AGE_MS || age < -CLOCK_SKEW_MS) return null

  const total = Number(data.total)
  const itemCount = Number(data.itemCount)

  return {
    orderNumber: typeof data.orderNumber === 'string' ? data.orderNumber : orderNumber,
    total: Number.isFinite(total) ? total : 0,
    itemCount: Number.isFinite(itemCount) ? itemCount : 0,
  }
}

async function sendToAdmins(
  order: PushOrder,
  dependencies: NotifyOrderDependencies,
): Promise<void> {
  const subscriptions = await dependencies.getSubscriptions()

  const message = JSON.stringify({
    title: 'New order',
    body: `${order.orderNumber}, Rs ${order.total}, ${order.itemCount} items`,
    url: '/admin/orders',
  })

  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await dependencies.sendPush(subscription, message)
      } catch (error) {
        const statusCode = (error as { statusCode?: unknown }).statusCode
        if (statusCode === 404 || statusCode === 410) {
          await dependencies.deleteSubscription(subscription).catch(() => undefined)
        }
      }
    }),
  )
}

function timestampToMillis(value: unknown): number | null {
  if (!value || typeof value !== 'object') return null

  if ('toMillis' in value && typeof value.toMillis === 'function') {
    const millis = value.toMillis()
    return Number.isFinite(millis) ? millis : null
  }

  if ('seconds' in value && typeof value.seconds === 'number') {
    return value.seconds * 1000
  }

  return null
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return 'Unknown error'
}

function respond(res: ServerResponse, statusCode: number): void {
  sendJson(res, statusCode, {})
}

function respondError(res: ServerResponse): void {
  if (res.headersSent || res.writableEnded) {
    if (!res.writableEnded) res.end()
    return
  }

  sendJson(res, 500, { error: 'notify_failed' })
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  if (res.writableEnded) return

  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}
