import { safeImageSrc } from '@/lib/productImage'
import { orderSettings } from '@/data/site'
import { STRENGTH_LEVELS, SUGAR_LEVELS } from '@/types'
import type { CartItem, CartTotals, Product, SugarLevel, TeaStrength } from '@/types'

// Delivery instructions belong to the whole order. Keep drafts in this tab only.
export function deliveryNote(value?: string): string {
  const key = 'chai-on:delivery-note:v1'
  try {
    if (value === '') sessionStorage.removeItem(key)
    else if (value !== undefined) sessionStorage.setItem(key, value)
    return sessionStorage.getItem(key)?.slice(0, 300) ?? ''
  } catch {
    return ''
  }
}

export const CART_STORAGE_KEY = 'chai-on:cart:v1'

/** Stable key so the same tea + customization merges into one cart line. */
export function cartLineId(
  productId: string,
  sugar: SugarLevel,
  strength: TeaStrength,
): string {
  return `${productId}::${sugar}::${strength}`
}

export function clampQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1
  const whole = Math.trunc(quantity)
  return Math.min(orderSettings.maxQuantityPerLine, Math.max(1, whole))
}

export function createCartLine(
  product: Product,
  sugar: SugarLevel,
  strength: TeaStrength,
  quantity: number,
): CartItem {
  return {
    id: cartLineId(product.id, sugar, strength),
    productId: product.id,
    name: product.name,
    imageUrl: product.imageUrl,
    unitPrice: product.price,
    quantity: clampQuantity(quantity),
    sugar,
    strength,
  }
}

export function calculateCartTotals(
  items: CartItem[],
  deliveryCharge: number = orderSettings.deliveryCharge,
): CartTotals {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0)
  const flatDelivery = subtotal > 0 ? Math.max(0, Math.trunc(deliveryCharge)) : 0

  return {
    subtotal,
    deliveryCharge: flatDelivery,
    total: subtotal + flatDelivery,
    itemCount,
  }
}

/**
 * Reads the cart from localStorage and reconciles it with the catalog:
 * unknown/unavailable products are dropped and prices are refreshed from the
 * product data so a stale cart can never show an outdated price.
 */
export function readStoredCart(products: Product[] | null): CartItem[] {
  if (typeof window === 'undefined') return []

  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY)
    if (!raw) return []

    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    const catalog = new Map(products?.map((product) => [product.id, product]))
    const merged = new Map<string, CartItem>()

    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue

      const record = entry as Record<string, unknown>
      const productId = typeof record.productId === 'string' ? record.productId : ''
      if (!productId || productId.includes('/')) continue
      // A pending snapshot is display-only. Never use it for order pricing.
      const product = products ? catalog.get(productId) : {
        id: productId,
        name: typeof record.name === 'string' ? record.name : productId,
        imageUrl: safeImageSrc(typeof record.imageUrl === 'string' ? record.imageUrl : null),
        price: typeof record.unitPrice === 'number' && Number.isSafeInteger(record.unitPrice)
          ? Math.max(0, record.unitPrice) : 0,
        isAvailable: true,
        isActive: true,
      }
      if (!product || !product.isAvailable || product.isActive === false) continue

      const sugar = record.sugar
      const strength = record.strength
      if (typeof sugar !== 'string' || !(SUGAR_LEVELS as readonly string[]).includes(sugar)) {
        continue
      }
      if (
        typeof strength !== 'string' ||
        !(STRENGTH_LEVELS as readonly string[]).includes(strength)
      ) {
        continue
      }

      const quantity = clampQuantity(
        typeof record.quantity === 'number' ? record.quantity : 1,
      )
      const lineId = cartLineId(
        product.id,
        sugar as SugarLevel,
        strength as TeaStrength,
      )
      const existing = merged.get(lineId)

      if (existing) {
        existing.quantity = clampQuantity(existing.quantity + quantity)
        continue
      }

      merged.set(lineId, {
        id: lineId,
        productId: product.id,
        name: product.name,
        imageUrl: product.imageUrl,
        unitPrice: product.price,
        quantity,
        sugar: sugar as SugarLevel,
        strength: strength as TeaStrength,
      })
    }

    return Array.from(merged.values())
  } catch {
    return []
  }
}

export function writeStoredCart(items: CartItem[]): void {
  if (typeof window === 'undefined') return

  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items.map(item => ({
      ...item,
      // Uploaded photos can exceed localStorage limits and are restored live.
      imageUrl: item.imageUrl?.startsWith('data:') ? undefined : item.imageUrl,
    }))))
  } catch {
    // Storage can be unavailable (private mode / quota).
    // The cart still works for the current session.
  }
}
