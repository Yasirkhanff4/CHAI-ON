import { useEffect } from 'react'
import {
  ADMIN_SERVICE_WORKER_SCOPE,
  ADMIN_SERVICE_WORKER_URL,
  ensureAdminServiceWorker,
} from '@/lib/pwa/adminServiceWorker'

const MANIFEST_HREF = '/admin/manifest.webmanifest'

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
    void ensureAdminServiceWorker().catch((error) => {
      console.error(
        `[admin-pwa] Could not register the admin service worker at ${ADMIN_SERVICE_WORKER_URL} (scope ${ADMIN_SERVICE_WORKER_SCOPE}).`,
        error,
      )
    })
  }, [])

  return null
}
