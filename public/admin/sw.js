/* Admin-only service worker. No request is cached or rewritten. */
const ADMIN_PREFIX = '/admin/'
const DEFAULT_URL = '/admin/orders'
const ICON = '/admin/icons/icon-192.png'

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', () => {
  // Intentionally no respondWith: the browser handles every admin request normally.
})

self.addEventListener('push', (event) => {
  let payload = {}

  try {
    payload = event.data ? event.data.json() : {}
  } catch {
    payload = {}
  }

  if (!payload || typeof payload !== 'object') payload = {}

  const title = typeof payload.title === 'string' && payload.title ? payload.title : 'New order'
  const body = typeof payload.body === 'string' ? payload.body : ''
  const url = normalizeAdminUrl(payload.url)

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      })

      const visibleAdminWindow = windows.some(
        (client) => isAdminClient(client) && client.visibilityState === 'visible' && client.focused,
      )

      // The admin is already looking at the panel; the live order feed is enough.
      if (visibleAdminWindow) return

      await self.registration.showNotification(title, {
        body,
        icon: ICON,
        badge: ICON,
        tag: 'new-order',
        renotify: true,
        data: { url },
      })
    })(),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()

  const target = normalizeAdminUrl(event.notification.data && event.notification.data.url)

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      })

      for (const client of windows) {
        if (!isAdminClient(client)) continue

        try {
          if (typeof client.navigate === 'function') {
            await client.navigate(target)
          }
          await client.focus()
          return
        } catch {
          // Try the next window, or open a fresh one below.
        }
      }

      await self.clients.openWindow(target)
    })(),
  )
})

function isAdminClient(client) {
  try {
    const url = new URL(client.url)
    return url.origin === self.location.origin && url.pathname.startsWith(ADMIN_PREFIX)
  } catch {
    return false
  }
}

function normalizeAdminUrl(value) {
  try {
    const url = new URL(typeof value === 'string' && value ? value : DEFAULT_URL, self.location.origin)

    if (url.origin !== self.location.origin) return new URL(DEFAULT_URL, self.location.origin).href
    if (!url.pathname.startsWith(ADMIN_PREFIX)) return new URL(DEFAULT_URL, self.location.origin).href

    return url.href
  } catch {
    return new URL(DEFAULT_URL, self.location.origin).href
  }
}
