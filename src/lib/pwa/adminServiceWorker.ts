export const ADMIN_SERVICE_WORKER_URL = '/admin/sw.js'
export const ADMIN_SERVICE_WORKER_SCOPE = '/admin/'
export const ADMIN_SERVICE_WORKER_TIMEOUT_MS = 15_000
const UNREGISTER_TIMEOUT_MS = 2_000

type WorkerLike = {
  state: ServiceWorkerState
  addEventListener: (type: 'statechange', listener: () => void) => void
  removeEventListener: (type: 'statechange', listener: () => void) => void
}

export type RegistrationLike = {
  active: WorkerLike | null
  installing: WorkerLike | null
  waiting: WorkerLike | null
}

let pendingRegistration: Promise<ServiceWorkerRegistration> | null = null

/**
 * Registers the admin worker early and returns a registration with an active
 * worker. A stale registration is removed and registered once more.
 */
export function ensureAdminServiceWorker(): Promise<ServiceWorkerRegistration> {
  if (!pendingRegistration) {
    pendingRegistration = ensureAdminServiceWorkerOnce()
      .catch(async (error) => {
        if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) throw error

        const existing = await getExactRegistration()
        if (existing && !(await unregisterQuietly(existing))) {
          throw new Error('The existing admin service worker registration could not be removed.')
        }

        return registerAndWait()
      })
      .finally(() => {
        pendingRegistration = null
      })
  }

  return pendingRegistration
}

async function ensureAdminServiceWorkerOnce(): Promise<ServiceWorkerRegistration> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    throw new Error('Service workers are not supported in this browser.')
  }

  const existing = await getExactRegistration()

  if (existing && !isStaleRegistration(existing)) {
    return waitForActiveWorker(existing)
  }

  if (existing) {
    if (!(await unregisterQuietly(existing))) {
      throw new Error('The stale admin service worker registration could not be removed.')
    }
  }

  return registerAndWait()
}

async function getExactRegistration(): Promise<ServiceWorkerRegistration | null> {
  const registration = await navigator.serviceWorker.getRegistration(ADMIN_SERVICE_WORKER_SCOPE)
  if (!registration) return null

  const expectedScope = new URL(ADMIN_SERVICE_WORKER_SCOPE, window.location.href).href
  return registration.scope === expectedScope ? registration : null
}

function isStaleRegistration(registration: ServiceWorkerRegistration): boolean {
  const workers = [registration.active, registration.installing, registration.waiting].filter(
    (worker): worker is ServiceWorker => worker !== null,
  )

  if (workers.length === 0 || workers.every((worker) => worker.state === 'redundant')) {
    return true
  }

  // A registration for the right scope can still point at an older script
  // (for example a duplicate created before the admin worker was renamed).
  const expectedScript = new URL(ADMIN_SERVICE_WORKER_URL, window.location.href).href
  return workers.some((worker) => worker.scriptURL !== expectedScript)
}

async function unregisterQuietly(registration: ServiceWorkerRegistration): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined

  try {
    return await Promise.race([
      registration.unregister().catch(() => false),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), UNREGISTER_TIMEOUT_MS)
      }),
    ])
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

async function registerAndWait(): Promise<ServiceWorkerRegistration> {
  const registration = await navigator.serviceWorker.register(ADMIN_SERVICE_WORKER_URL, {
    scope: ADMIN_SERVICE_WORKER_SCOPE,
    updateViaCache: 'none',
  })

  return waitForActiveWorker(registration)
}

/**
 * Resolves when the registration has an activated worker. It deliberately does
 * not wait for the page to be controlled: pushManager.subscribe only needs an
 * active worker, not a controlled client.
 */
export async function waitForActiveWorker<T extends RegistrationLike>(
  registration: T,
  timeoutMs = ADMIN_SERVICE_WORKER_TIMEOUT_MS,
): Promise<T> {
  if (registration.active?.state === 'activated') return registration

  return new Promise<T>((resolve, reject) => {
    const watched = new Set<WorkerLike>()
    let finished = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const cleanup = () => {
      if (timer !== undefined) {
        clearTimeout(timer)
        timer = undefined
      }

      for (const worker of watched) worker.removeEventListener('statechange', check)
    }

    const watch = (worker: WorkerLike | null) => {
      if (!worker || watched.has(worker)) return
      watched.add(worker)
      worker.addEventListener('statechange', check)
    }

    const check = () => {
      if (finished) return

      if (registration.active?.state === 'activated') {
        finished = true
        cleanup()
        resolve(registration)
        return
      }

      watch(registration.installing)
      watch(registration.waiting)

      const workers = [registration.active, registration.installing, registration.waiting].filter(
        (worker): worker is WorkerLike => worker !== null,
      )

      if (workers.length > 0 && workers.every((worker) => worker.state === 'redundant')) {
        finished = true
        cleanup()
        reject(new Error('The admin service worker became redundant before activating.'))
      }
    }

    timer = setTimeout(() => {
      if (finished) return

      finished = true
      cleanup()
      reject(
        new Error(
          `Timed out after ${timeoutMs}ms waiting for the admin service worker to activate.`,
        ),
      )
    }, timeoutMs)

    watch(registration.active)
    check()
  })
}
