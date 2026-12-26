import {
  generateOrderNumber, isOrderingOpen, priceItems, type ProductRecord,
} from '../../../functions/src/business.ts'
import { categoryForProduct, supportsTeaOptions } from '../../../src/data/menu.ts'
import { Failure } from './errors.ts'
import type { Database, Data } from './firestore.ts'
import type { Input } from './validation.ts'

async function digest(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value))
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    n => n.toString(16).padStart(2, '0')).join('')
}

export function quote(input: Input, docs: Map<string, Data>, now: Date) {
  const settings = docs.get('settings/store')
  if (!settings) throw new Failure('CLOSED')
  const { deliveryCharge, minimumOrder, openingTime, closingTime } = settings
  const time = (value: unknown): value is string =>
    typeof value === 'string' && /^([01]?\d|2[0-3]):[0-5]\d$/.test(value)
  if (settings.isOrderingOpen !== true || !time(openingTime) || !time(closingTime) ||
      typeof deliveryCharge !== 'number' || !Number.isSafeInteger(deliveryCharge) ||
      deliveryCharge < 0 || deliveryCharge > 10000 || typeof minimumOrder !== 'number' ||
      !Number.isSafeInteger(minimumOrder) || minimumOrder < 0 ||
      !isOrderingOpen({ ...settings, businessName: '', contactPhone: '', isOrderingOpen: true,
        deliveryCharge, minimumOrder, openingTime, closingTime }, now)) throw new Failure('CLOSED')
  const products = new Map<string, ProductRecord>()
  for (const line of input.items) {
    const product = docs.get('products/' + line.productId)
    if (!product || typeof product.name !== 'string' || !product.name.trim() || product.name.length > 80 ||
        product.isActive !== true || product.isAvailable !== true || typeof product.price !== 'number') {
      throw new Failure('UNAVAILABLE')
    }
    if (!supportsTeaOptions(categoryForProduct({ name: product.name })) &&
        (line.sugar !== 'normal' || line.strength !== 'normal')) throw new Failure('INVALID')
    products.set(line.productId, { name: product.name, price: product.price, isAvailable: true, isActive: true })
  }
  let priced
  try { priced = priceItems(input.items, products) } catch { throw new Failure('INVALID') }
  const { lines, subtotal, itemCount, unavailable } = priced
  if (unavailable.length) throw new Failure('UNAVAILABLE')
  if (subtotal < minimumOrder) throw new Failure('MINIMUM')
  if (!subtotal || subtotal > 1000000) throw new Failure('INVALID')
  const total = subtotal + deliveryCharge
  const result = { items: lines, itemCount, subtotal, deliveryCharge, total }
  if (input.expectedTotal !== total || input.expectedDelivery !== deliveryCharge ||
      input.items.some((line, i) => products.get(line.productId)?.price !== input.expectedPrices[i])) {
    throw new Failure('QUOTE_CHANGED', result)
  }
  return result
}

export async function createOrder(db: Database, uid: string, ip: string | null, input: Input) {
  const [key, fingerprint, userKey, networkKey] = await Promise.all([
    digest([uid, input.requestKey]), digest(input), digest(['uid', uid]), ip && digest(['ip', ip]),
  ])
  const requestPath = 'orderRequests/worker_' + key
  const limits = new Map([['rateLimits/worker_' + userKey, 12]])
  if (networkKey) limits.set('rateLimits/worker_' + networkKey, 60)
  const paths = ['settings/store', ...new Set(input.items.map(item => 'products/' + item.productId))]
  for (let attempt = 0; attempt < 3; attempt++) {
    let transaction = ''
    try {
      transaction = await db.begin()
      const control = await db.read(transaction, [requestPath, ...limits.keys()])
      const previous = control.get(requestPath)
      if (previous) {
        const number = previous.orderNumber
        if (previous.customerId !== uid || previous.fingerprint !== fingerprint ||
            typeof number !== 'string' || !/^CO-\d{6}-[A-Z0-9]{4}$/.test(number)) throw new Failure('KEY_CONFLICT')
        const path = 'orders/' + number
        const order = (await db.read(transaction, [path])).get(path)
        if (!order || order.customerId !== uid) throw new Failure('UPSTREAM')
        return { order, replayed: true }
      }
      const stamp = Date.now()
      const writes = Array.from(limits, ([path, max]) => {
        const attempts = control.get(path)?.attempts ?? []
        if (!Array.isArray(attempts)) throw new Failure('UPSTREAM')
        const recent = attempts.filter(t => typeof t === 'number' && t > stamp - 3600000)
        if (recent.length >= max) throw new Failure('LIMITED')
        return db.write(path, { attempts: [...recent, stamp], updatedAt: new Date(stamp) })
      })
      const docs = await db.read(transaction, paths, ['price','name','isActive','isAvailable',
        'openingTime','closingTime','minimumOrder','deliveryCharge','isOrderingOpen'])
      const now = new Date()
      let pricing
      try { pricing = quote(input, docs, now) } catch (error) {
        // Count rejected business requests without creating an order or consuming the request key.
        if (error instanceof Failure) {
          await db.commit(transaction, writes)
          transaction = ''
        }
        throw error
      }
      const orderNumber = generateOrderNumber(now)
      const d = input.details
      const order = {
        orderNumber, orderId: orderNumber, customerId: uid, customerName: d.fullName, phone: d.phone,
        building: d.building, floor: d.floor, officeOrShop: d.officeOrShop,
        deliveryInstructions: d.deliveryInstructions || null, ...pricing,
        paymentMethod: 'COD', paymentStatus: 'UNPAID', orderStatus: 'NEW',
        assignedTo: null, assignedToName: null,
        statusHistory: [{ status: 'NEW', at: now, by: 'customer' }], createdAt: now, updatedAt: now,
      }
      await db.commit(transaction, [
        ...writes, db.write('orders/' + orderNumber, order, true),
        db.write(requestPath, { orderNumber, customerId: uid, fingerprint, createdAt: now }, true),
      ])
      transaction = ''
      return { order, replayed: false }
    } catch (error) {
      if (!(error instanceof Failure) || error.code !== 'CONFLICT' || attempt === 2) throw error
    } finally {
      if (transaction) await db.rollback(transaction).catch(() => undefined)
    }
    await new Promise(resolve => setTimeout(resolve, 30 * (attempt + 1) + Math.random() * 70))
  }
  throw new Failure('CONFLICT')
}
