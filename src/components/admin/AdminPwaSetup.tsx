import { useEffect } from 'react'

const MANIFEST_HREF = '/admin/manifest.webmanifest'
const SERVICE_WORKER_URL = '/admin/sw.js'

/**
 * Adds the admin-only manifest and registers the pass-through admin service
 * worker. Both are scoped so customer pages never become installable.
 */
export function AdminPwaSetup() {
  useEffect(() => {
    const link = document.createElement('link')
    link.rel = 'manifest'
    link.href = MANIFEST_HREF
    document.head.appendChild(link)

    return () => {
      link.remove()
    }
  }, [])

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return

    void navigator.serviceWorker.register(SERVICE_WORKER_URL, { scope: '/admin/' }).catch(() => {
      // The admin stays fully usable if service worker registration fails.
    })
  }, [])

  return null
}
