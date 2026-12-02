import { useSyncExternalStore } from 'react'
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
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

export function isPushSupported(): boolean {
  if (typeof window === 'undefined') return false

  return (
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    Boolean(VAPID_PUBLIC_KEY) &&
    typeof crypto !== 'undefined' &&
    typeof crypto.subtle !== 'undefined'
  )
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
    const registration = await navigator.serviceWorker.ready
    const subscription = await registration.pushManager.getSubscription()
    if (!subscription) return 'available'

    const id = await subscriptionId(subscription.endpoint)
    const snapshot = await getDoc(doc(getDb(), SUBSCRIPTIONS_COLLECTION, id))
    const data = snapshot.data()

    return snapshot.exists() && data?.uid === user.uid ? 'enabled' : 'available'
  } catch {
    // A temporary Firestore failure should not hide the prompt forever; the
    // enable flow can safely reuse an existing browser subscription.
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
 */
export async function enablePushNotifications(): Promise<EnablePushResult> {
  if (state.busy) return 'failed'
  if (isIosSafari() && !isInstalled()) {
    updateState({ status: 'ios-install' })
    return 'ios-install'
  }
  if (!isPushSupported()) {
    updateState({ status: 'unsupported' })
    return 'unsupported'
  }

  updateState({ busy: true })

  try {
    const permission = await Notification.requestPermission()

    if (permission !== 'granted') {
      updateState({
        status: permission === 'denied' ? 'blocked' : 'available',
        busy: false,
      })
      return permission === 'denied' ? 'denied' : 'dismissed'
    }

    const user = getFirebaseAuth().currentUser
    if (!user) {
      updateState({ busy: false })
      return 'failed'
    }

    const registration = await navigator.serviceWorker.ready
    let subscription = await registration.pushManager.getSubscription()

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY as string),
      })
    }

    const json = subscription.toJSON()
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      throw new Error('The browser returned an incomplete push subscription.')
    }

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
    return 'enabled'
  } catch {
    updateState({ busy: false })
    return 'failed'
  }
}

/** Turns notifications off for this browser and removes its Firestore row. */
export async function disablePushNotifications(): Promise<void> {
  if (state.busy) return
  updateState({ busy: true })

  try {
    if (isPushSupported()) {
      const registration = await navigator.serviceWorker.ready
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
