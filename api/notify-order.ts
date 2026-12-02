import type { IncomingMessage, ServerResponse } from 'node:http'
import { cert, getApps, initializeApp } from 'firebase-admin/app'
import type { App, ServiceAccount } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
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
const ORDER_NUMBER_PATTERN = /^CO-[0-9]{6}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/

/** Explicitly use the Vercel Node.js runtime (the default, stated for clarity). */
export const config = { runtime: 'nodejs' }

type ApiRequest = IncomingMessage & { body?: unknown }

type PushOrder = {
  orderNumber: string
  total: number
  itemCount: number
}

let adminApp: App | null = null
let vapidReady = false

export default async function handler(req: ApiRequest, res: ServerResponse): Promise<void> {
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

  try {
    const app = getAdminApp()
    configureWebPush()

    let uid: string
    try {
      const decoded = await getAuth(app).verifyIdToken(token)
      uid = decoded.uid
    } catch {
      respond(res, 200)
      return
    }

    const order = await claimOrder(app, orderNumber, uid)
    if (!order) {
      respond(res, 200)
      return
    }

    await sendToAdmins(app, order)
    respond(res, 200)
  } catch {
    // Never include tokens, credentials or order details in the response.
    respond(res, 500)
  }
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
  const parsed = JSON.parse(raw) as Record<string, unknown>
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
    if (!snapshot.exists) return null

    const data = snapshot.data() ?? {}
    if (data.customerId !== uid) return null
    if (data.pushSentAt != null) return null

    const createdMs = timestampToMillis(data.createdAt)
    if (createdMs === null) return null

    const age = Date.now() - createdMs
    if (age > MAX_ORDER_AGE_MS || age < -CLOCK_SKEW_MS) return null

    transaction.update(orderRef, { pushSentAt: FieldValue.serverTimestamp() })

    const total = Number(data.total)
    const itemCount = Number(data.itemCount)

    return {
      orderNumber: typeof data.orderNumber === 'string' ? data.orderNumber : orderNumber,
      total: Number.isFinite(total) ? total : 0,
      itemCount: Number.isFinite(itemCount) ? itemCount : 0,
    }
  })
}

async function sendToAdmins(app: App, order: PushOrder): Promise<void> {
  const db = getFirestore(app)
  const snapshot = await db.collection('adminPushSubscriptions').get()

  const message = JSON.stringify({
    title: 'New order',
    body: `${order.orderNumber}, Rs ${order.total}, ${order.itemCount} items`,
    url: '/admin/orders',
  })

  await Promise.all(
    snapshot.docs.map(async (entry) => {
      const data = entry.data()
      const endpoint = data.endpoint
      const p256dh = data.keys?.p256dh
      const auth = data.keys?.auth

      if (typeof endpoint !== 'string' || typeof p256dh !== 'string' || typeof auth !== 'string') {
        return
      }

      try {
        await sendNotification({ endpoint, keys: { p256dh, auth } }, message, { TTL: 300 })
      } catch (error) {
        const statusCode = (error as { statusCode?: unknown }).statusCode
        if (statusCode === 404 || statusCode === 410) {
          await entry.ref.delete().catch(() => undefined)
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

function respond(res: ServerResponse, statusCode: number): void {
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end('{}')
}
