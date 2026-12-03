import { useSyncExternalStore } from 'react'
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { ensureAdminServiceWorker } from '@/lib/pwa/adminServiceWorker'
import { getDb, getFirebaseAuth, isFirebaseConfigured } from '@/lib/firebase/config'
import { isInstalled, isIosSafari } from '@/lib/pwa/installPrompt'

const DISMISSED_KEY = 'chayon_admin_push_dismissed_until'
const DISMISS_DAYS = 7
const SUBSCRIPTIONS_COLLECTION = 'adminPushSubscriptions'
const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export type PushStatus =
  | 'loading'
  | 'unsupported'
  | 'ios-install'
  | 'blocked'
  | 'available'
  | 'enabled'

export type EnablePushResult =
  | 'enabled'
  | 'denied'
  | 'dismissed'
  | 'unsupported'
  | 'ios-install'
  | 'failed'

export type EnablePushFailureReason =
  | 'blocked'
  | 'dismissed'
  | 'missing-vapid-key'
  | 'missing-config'
  | 'service-worker'
  | 'firestore-permission'
  | 'unsupported'
  | 'ios-install'
  | 'not-signed-in'
  | 'unknown'

export type EnablePushOutcome =
  | { result: 'enabled' }
  | { result: 'failed'; reason: EnablePushFailureReason }

type PushState = {
  status: PushStatus
  dismissed: boolean
  busy: boolean
}

const SERVER_STATE: PushState = {
  status: 'loading',
  dismissed: false,
  busy: false,
}

function readDismissed(): boolean {
  try {
    if (typeof window === 'undefined') return false
    const raw = window.localStorage.getItem(DISMISSED_KEY)
    if (!raw) return false
    const until = Number(raw)
    return Number.isFinite(until) && until > Date.now()
  } catch {
    return false
  }
}

let state: PushState = {
  status: 'loading',
  dismissed: readDismissed(),
  busy: false,
}

const listeners = new Set<() => void>()
let refreshToken = 0

function updateState(patch: Partial<PushState>) {
  state = { ...state, ...patch }
  for (const listener of listeners) listener()
}

export function subscribePushState(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getPushSnapshot() {
  return state
}

export function getPushServerSnapshot() {
  return SERVER_STATE
}

export function useAdminPush() {
  return useSyncExternalStore(subscribePushState, getPushSnapshot, getPushServerSnapshot)
}

function isPushEnvironmentSupported(): boolean {
  if (typeof window === 'undefined') return false

  return (
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    typeof crypto !== 'undefined' &&
    typeof crypto.subtle !== 'undefined'
  )
}

export function isPushSupported(): boolean {
  return isPushEnvironmentSupported() && Boolean(VAPID_PUBLIC_KEY)
}

function isPermissionDenied(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'permission-denied'
  )
}

function currentNotificationPermission(): NotificationPermission {
  return typeof Notification !== 'undefined' ? Notification.permission : 'default'
}

function failEnable(
  reason: EnablePushFailureReason,
  detail: string,
  error?: unknown,
): EnablePushOutcome {
  if (error === undefined) {
    console.error(`[admin-push] ${detail}`)
  } else {
    console.error(`[admin-push] ${detail}`, error)
  }

  return { result: 'failed', reason }
}

async function detectPushStatus(): Promise<PushStatus> {
  if (isIosSafari() && !isInstalled()) return 'ios-install'
  if (!isPushSupported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'

  if (!isFirebaseConfigured) return 'unsupported'

  const user = getFirebaseAuth().currentUser
  if (!user) return 'available'
  if (Notification.permission !== 'granted') return 'available'

  try {
    const registration = await ensureAdminServiceWorker()
    const subscription = await registration.pushManager.getSubscription()
    if (!subscription) return 'available'

    const id = await subscriptionId(subscription.endpoint)
    const snapshot = await getDoc(doc(getDb(), SUBSCRIPTIONS_COLLECTION, id))
    const data = snapshot.data()

    return snapshot.exists() && data?.uid === user.uid ? 'enabled' : 'available'
  } catch (error) {
    // A temporary Firestore or service worker failure should not hide the
    // prompt forever; the enable flow can safely reuse an existing subscription.
    console.error('[admin-push] Could not read the current push subscription.', error)
    return 'available'
  }
}

export async function refreshPushStatus(): Promise<void> {
  const token = ++refreshToken
  const status = await detectPushStatus()
  if (token !== refreshToken) return
  updateState({ status })
}

/**
 * Enables push for the signed-in admin. Must be called straight from a click:
 * the permission prompt needs a user gesture.
 *
 * Returns a plain failure reason so the header can explain what went wrong;
 * technical details go to the console without any credentials.
 */
export async function enablePushNotificationsDetailed(): Promise<EnablePushOutcome> {
  if (state.busy) {
    console.error('[admin-push] Cannot enable notifications while another request is in progress.')
    return { result: 'failed', reason: 'unknown' }
  }

  if (isIosSafari() && !isInstalled()) {
    updateState({ status: 'ios-install' })
    return failEnable('ios-install', 'iPhone notifications require the installed admin app.')
  }

  if (!isPushEnvironmentSupported()) {
    updateState({ status: 'unsupported' })
    return failEnable('unsupported', 'This browser does not support Web Push notifications.')
  }

  const vapidPublicKey = VAPID_PUBLIC_KEY
  if (!vapidPublicKey) {
    updateState({ status: 'unsupported' })
    return failEnable('missing-vapid-key', 'VITE_VAPID_PUBLIC_KEY is missing from the build environment.')
  }

  if (Notification.permission === 'denied') {
    updateState({ status: 'blocked' })
    return failEnable('blocked', 'Notification permission is denied in this browser.')
  }

  if (!isFirebaseConfigured) {
    updateState({ status: 'unsupported' })
    return failEnable('missing-config', 'Firebase is not configured for this build.')
  }

  updateState({ busy: true })

  let permission: NotificationPermission
  try {
    permission = await Notification.requestPermission()
  } catch (error) {
    updateState({ busy: false })
    return failEnable('unknown', 'The browser failed to request notification permission.', error)
  }

  if (permission !== 'granted') {
    const blocked = permission === 'denied'
    updateState({ status: blocked ? 'blocked' : 'available', busy: false })
    return failEnable(
      blocked ? 'blocked' : 'dismissed',
      blocked
        ? 'The admin denied notification permission.'
        : 'The notification permission prompt was dismissed.',
    )
  }

  const user = getFirebaseAuth().currentUser
  if (!user) {
    updateState({ busy: false })
    return failEnable('not-signed-in', 'No signed-in admin was found while enabling notifications.')
  }

  let registration: ServiceWorkerRegistration
  try {
    registration = await ensureAdminServiceWorker()
  } catch (error) {
    updateState({ busy: false })
    return failEnable('service-worker', 'The admin service worker did not become ready.', error)
  }

  let subscription: PushSubscription
  try {
    const existing = await registration.pushManager.getSubscription()
    subscription =
      existing ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      }))
  } catch (error) {
    updateState({ busy: false })

    if (isPermissionDenied(error) || currentNotificationPermission() === 'denied') {
      updateState({ status: 'blocked' })
      return failEnable(
        'blocked',
        'The browser refused the push subscription because notifications are blocked.',
        error,
      )
    }

    return failEnable('unknown', 'The browser could not create a push subscription.', error)
  }

  let json: PushSubscriptionJSON
  try {
    json = subscription.toJSON()
  } catch (error) {
    updateState({ busy: false })
    return failEnable('unknown', 'The browser returned an unreadable push subscription.', error)
  }

  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    updateState({ busy: false })
    return failEnable('unknown', 'The browser returned an incomplete push subscription.')
  }

  try {
    await setDoc(doc(getDb(), SUBSCRIPTIONS_COLLECTION, await subscriptionId(json.endpoint)), {
      uid: user.uid,
      endpoint: json.endpoint,
      keys: {
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
      },
      userAgent: (navigator.userAgent || '').slice(0, 512),
      createdAt: serverTimestamp(),
    })
  } catch (error) {
    updateState({ busy: false })

    if (isPermissionDenied(error)) {
      return failEnable('firestore-permission', 'Firestore denied the push subscription write.', error)
    }

    return failEnable('unknown', 'Saving the push subscription failed.', error)
  }

  try {
    await registration.showNotification('Notifications are on', {
      body: 'You will be notified when a new order arrives.',
      icon: '/admin/icons/icon-192.png',
      badge: '/admin/icons/icon-192.png',
      tag: 'new-order-test',
    })
  } catch {
    // The subscription is saved; a blocked test banner does not undo it.
  }

  updateState({ status: 'enabled', busy: false, dismissed: false })
  try {
    window.localStorage.removeItem(DISMISSED_KEY)
  } catch {
    // The banner stays hidden this session even if storage is blocked.
  }

  return { result: 'enabled' }
}

/** Banner-compatible wrapper; the header uses the detailed outcome instead. */
export async function enablePushNotifications(): Promise<EnablePushResult> {
  const outcome = await enablePushNotificationsDetailed()

  if (outcome.result === 'enabled') return 'enabled'

  switch (outcome.reason) {
    case 'blocked':
      return 'denied'
    case 'dismissed':
      return 'dismissed'
    case 'unsupported':
      return 'unsupported'
    case 'ios-install':
      return 'ios-install'
    default:
      return 'failed'
  }
}

/** Turns notifications off for this browser and removes its Firestore row. */
export async function disablePushNotifications(): Promise<void> {
  if (state.busy) return
  updateState({ busy: true })

  try {
    if (isPushSupported()) {
      const registration = await ensureAdminServiceWorker()
      const subscription = await registration.pushManager.getSubscription()

      if (subscription) {
        try {
          const id = await subscriptionId(subscription.endpoint)
          await deleteDoc(doc(getDb(), SUBSCRIPTIONS_COLLECTION, id))
        } catch {
          // The sender also deletes subscriptions that return 404/410.
        }

        await subscription.unsubscribe().catch(() => false)
      }
    }

    updateState({
      status:
        typeof Notification !== 'undefined' && Notification.permission === 'denied'
          ? 'blocked'
          : 'available',
      busy: false,
    })
  } catch {
    updateState({ busy: false })
  }
}

export function dismissPushBanner(): void {
  try {
    if (typeof window !== 'undefined') {
      const until = Date.now() + DISMISS_DAYS * 24 * 60 * 60 * 1000
      window.localStorage.setItem(DISMISSED_KEY, String(until))
    }
  } catch {
    // Storage can be blocked; hiding the banner for this session is enough.
  }

  updateState({ dismissed: true })
}

async function subscriptionId(endpoint: string): Promise<string> {
  const bytes = new TextEncoder().encode(endpoint)
  const digest = await crypto.subtle.digest('SHA-256', bytes)

  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const output = new Uint8Array(raw.length)

  for (let index = 0; index < raw.length; index += 1) {
    output[index] = raw.charCodeAt(index)
  }

  return output
}
