import type { StoreSettings } from '@/data/settings'
import type { Product } from '@/types'
import { isFirebaseConfigured } from '@/lib/firebase/environment'

type Listener<T> = (value: T) => void
type Failure = (reason: unknown) => void

// One connection per document. Fall back to the existing SDK subscriptions
// when workers are unavailable, blocked or fail to start.
function connect() {
  const worker = new Worker(new URL('./public.worker.ts', import.meta.url), { type: 'module' })
  let products: Product[] | undefined
  let settings: StoreSettings | undefined
  let stopped = false
  const subscribers = new Set<() => void>()
  const offline = () => { if (!navigator.onLine) fallback() }
  function fallback() {
    if (stopped) return
    stopped = true
    worker.terminate()
    window.removeEventListener('offline', offline)
    for (const fn of subscribers) fn()
  }
  window.addEventListener('offline', offline)
  worker.onerror = fallback
  worker.onmessage = ({ data }) => {
    if (data.failed) return fallback()
    products = data.products ?? products
    settings = data.settings ?? settings
    for (const fn of subscribers) fn()
  }
  function subscribe<T>(get: () => T | undefined, next: Listener<T>, fail: Failure,
    load: () => Promise<(next: Listener<T>, fail: Failure) => () => void>) {
    let last: T | undefined
    let disposed = false
    let release: (() => void) | undefined
    const update = () => {
      if (stopped) {
        void load().then(start => { if (!disposed) release = start(next, fail) }).catch(fail)
        return
      }
      const value = get()
      if (value !== undefined && last !== value) {
        last = value
        next(value)
      }
    }
    subscribers.add(update)
    update()
    return () => {
      disposed = true
      subscribers.delete(update)
      release?.()
      if (!subscribers.size) {
        fallback()
        connection = undefined
      }
    }
  }
  return {
    subscribeProducts: (next: Listener<Product[]>, fail: Failure) =>
      subscribe(() => products, next, fail, async () => (await import('./catalog')).subscribeProducts),
    subscribeSettings: (next: Listener<StoreSettings>, fail: Failure) =>
      subscribe(() => settings, next, fail, async () => (await import('./settings')).subscribeSettings),
  }
}

let connection: ReturnType<typeof connect> | undefined

export function liveStore() {
  if (!isFirebaseConfigured || !navigator.onLine || !('Worker' in window) ||
      location.pathname.startsWith('/admin')) return
  try {
    connection ??= connect()
    return Promise.resolve(connection)
  } catch {
    return
  }
}

// Start fetching the public SDK concurrently with the first React render.
if (location.pathname === '/menu') liveStore()
