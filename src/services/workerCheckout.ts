import type { User } from 'firebase/auth'
import { useEmulators } from '@/lib/firebase/environment'
import { OrderError } from '@/lib/orders/errors'
import { formatPKR } from '@/lib/format'
import type { CustomerDetails, OrderSubmissionItem } from '@/types/order'

type QuoteRequest = {
  details: CustomerDetails
  items: OrderSubmissionItem[]
  requestKey: string
  paymentMethod: 'COD'
  expectedPrices: number[]
  expectedDelivery: number
  expectedTotal: number
}

export async function submitCheckout(user: User, input: QuoteRequest) {
  const endpoint = new URL(import.meta.env.VITE_CHECKOUT_API_URL)
  const loopback = ['localhost', '127.0.0.1'].includes(endpoint.hostname)
  if ((useEmulators ? !loopback : (loopback || endpoint.protocol !== 'https:')) ||
      endpoint.username || endpoint.password || endpoint.pathname !== '/api/orders' ||
      endpoint.search || endpoint.hash) {
    throw new OrderError('UNKNOWN', 'Online checkout is unavailable. Contact us on WhatsApp.')
  }

  const send = async (refresh: boolean) => {
    const token = await user.getIdToken(refresh)
    return fetch(endpoint, {
      method: 'POST', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(input), signal: AbortSignal.timeout(20000),
    })
  }
  let response: Response
  try {
    response = await send(false)
    if (response.status === 401) response = await send(true)
  } catch {
    throw new OrderError('NETWORK', 'Confirmation interrupted. Retry with the same details to check this order.')
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    if (data?.code === 'QUOTE_CHANGED' && Number.isSafeInteger(data.quote?.total)) {
      throw new OrderError('VALIDATION', 'Prices changed. The updated total is ' +
        formatPKR(data.quote.total) + '. Review the order summary and confirm again.')
    }
    const messages: Record<string, string> = {
      UNAVAILABLE: 'An item is no longer available. Please check the menu.',
      CLOSED: 'Ordering is paused or the shop is closed.',
      MINIMUM: 'Your cart is below the current minimum. Please review your cart.',
      INVALID: 'Check the delivery details, quantities and product options.',
      AUTH: 'Your session has expired. Reload this page and retry.',
      LIMITED: 'Too many attempts. Please wait before trying again.',
      KEY_CONFLICT: 'This checkout was already submitted with different details. Check tracking before placing another order.',
    }
    throw new OrderError('VALIDATION', Object.hasOwn(messages, data?.code) ? messages[data.code] :
      'We could not confirm your order. Retry with the same details. Your cart is safe.')
  }
  const order = data?.order
  if (!order || order.customerId !== user.uid || typeof order.orderNumber !== 'string' ||
      !/^CO-\d{6}-[A-Z0-9]{4}$/.test(order.orderNumber) || order.orderId !== order.orderNumber ||
      order.total !== input.expectedTotal || !Array.isArray(order.items) || !order.items.length) {
    throw new OrderError('UNKNOWN', 'Order confirmation is incomplete. Retry with the same details.')
  }
  return order as Record<string, unknown> & { orderNumber: string }
}
