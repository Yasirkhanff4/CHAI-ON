import {
  MAX_LINES, MAX_QUANTITY_PER_LINE, SUGAR_LEVELS, STRENGTH_LEVELS, normalizeDetails,
  validateDetails, normalizePhone, toE164, type SubmittedItem,
} from '../../../functions/src/business.ts'
import { Failure } from './errors.ts'

function exact(value: unknown, keys: string[]): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== keys.length || !keys.every(key => Object.hasOwn(value, key))) {
    throw new Failure('INVALID')
  }
}
const money = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

export function validate(body: unknown) {
  exact(body, ['requestKey','details','items','paymentMethod','expectedPrices','expectedDelivery','expectedTotal'])
  const { requestKey, items, expectedPrices, expectedTotal, expectedDelivery } = body
  if (typeof requestKey !== 'string' || !/^[A-Za-z0-9_-]{8,128}$/.test(requestKey) ||
      body.paymentMethod !== 'COD' || !Array.isArray(items) || !items.length || items.length > MAX_LINES ||
      !Array.isArray(expectedPrices) || expectedPrices.length !== items.length || !expectedPrices.every(money) ||
      !money(expectedDelivery) || !money(expectedTotal)) throw new Failure('INVALID')
  exact(body.details, ['fullName','phone','building','floor','officeOrShop','deliveryInstructions'])
  if (Object.values(body.details).some(value => typeof value !== 'string') ||
      !/^[+0-9() -]{10,20}$/.test(String(body.details.phone))) throw new Failure('INVALID')
  const details = normalizeDetails(body.details)
  if (Object.keys(validateDetails(details)).length) throw new Failure('INVALID')
  details.phone = toE164(normalizePhone(details.phone))
  const lines = items.map((item: unknown): SubmittedItem => {
    exact(item, ['productId','quantity','sugar','strength'])
    const { productId, quantity, sugar, strength } = item
    if (typeof productId !== 'string' || !productId.trim() || productId.length > 256 ||
        productId.includes('/') || Array.from(productId).some(char => char.charCodeAt(0) < 32) ||
        /^\.{1,2}$|^__.*__$/.test(productId) ||
        !money(quantity) || quantity < 1 || quantity > MAX_QUANTITY_PER_LINE ||
        !SUGAR_LEVELS.some(v => v === sugar) || !STRENGTH_LEVELS.some(v => v === strength)) {
      throw new Failure('INVALID')
    }
    return { productId, quantity, sugar: String(sugar), strength: String(strength) }
  })
  return { requestKey, details, items: lines, expectedPrices, expectedDelivery, expectedTotal }
}
export type Input = ReturnType<typeof validate>

export async function readBody(request: Request) {
  if (!request.body || request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    throw new Failure('INVALID')
  }
  const limit = 16384
  if (Number(request.headers.get('content-length')) > limit) throw new Failure('LARGE')
  const reader = request.body.getReader()
  const buffer = new Uint8Array(limit)
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (size + value.length > limit) {
      await reader.cancel()
      throw new Failure('LARGE')
    }
    buffer.set(value, size)
    size += value.length
  }
  try {
    return validate(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, size))))
  } catch {
    throw new Failure('INVALID')
  }
}
