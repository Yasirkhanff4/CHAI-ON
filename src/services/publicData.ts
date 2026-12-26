import { safeImageSrc } from '@/lib/productImage'
import { DEFAULT_STORE_SETTINGS, type StoreSettings } from '@/data/settings'
import type { Product } from '@/types'

function toNumber(value: unknown, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.trunc(parsed) : fallback
}

export function mapProduct(id: string, data: Record<string, unknown>): Product {
  return {
    id,
    name: String(data.name ?? 'Tea'),
    description: String(data.description ?? ''),
    price: Math.max(0, toNumber(data.price, 0)),
    // Accepts /images/…, an https url or an uploaded image data url only.
    imageUrl: safeImageSrc(typeof data.imageUrl === 'string' ? data.imageUrl : null),
    imagePosition: typeof data.imagePosition === 'string' ? data.imagePosition : undefined,
    badge: typeof data.badge === 'string' && data.badge ? data.badge : undefined,
    isAvailable: data.isAvailable !== false,
    isActive: data.isActive !== false,
    sortOrder: toNumber(data.sortOrder, 999),
  }
}

export function sortProducts(products: Product[]): Product[] {
  return [...products].sort(
    (a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999) || a.name.localeCompare(b.name),
  )
}

export function mapSettings(data: Record<string, unknown>): StoreSettings {
  const deliveryCharge = Number(data.deliveryCharge)
  const minimumOrder = Number(data.minimumOrder)

  return {
    businessName: String(data.businessName ?? DEFAULT_STORE_SETTINGS.businessName),
    contactPhone: String(data.contactPhone ?? DEFAULT_STORE_SETTINGS.contactPhone),
    deliveryCharge: Number.isFinite(deliveryCharge)
      ? Math.max(0, Math.trunc(deliveryCharge))
      : DEFAULT_STORE_SETTINGS.deliveryCharge,
    minimumOrder: Number.isFinite(minimumOrder)
      ? Math.max(0, Math.trunc(minimumOrder))
      : DEFAULT_STORE_SETTINGS.minimumOrder,
    openingTime: String(data.openingTime ?? DEFAULT_STORE_SETTINGS.openingTime),
    closingTime: String(data.closingTime ?? DEFAULT_STORE_SETTINGS.closingTime),
    isOrderingOpen: data.isOrderingOpen !== false,
  }
}
