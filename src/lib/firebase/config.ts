/**
 * Firebase client setup.
 *
 * The web config values are public identifiers, not secrets. If they are not
 * present the app runs in local mode: the storefront, cart and checkout keep
 * working against local storage while accounts, admin and tracking show a
 * clear setup notice instead of failing silently.
 *
 * Default checkout uses only Authentication and Firestore. The separately
 * deployed callable is opt-in. Web Push is independent of Cloud Messaging.
 */
import { getApps, initializeApp } from 'firebase/app'
import type { FirebaseApp } from 'firebase/app'
import {
  browserLocalPersistence,
  browserSessionPersistence,
  connectAuthEmulator,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth'
import type { Auth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import type { Firestore } from 'firebase/firestore'

import { BackendUnavailableError, firebaseConfig, isFirebaseConfigured, useEmulators } from './environment'
export { BackendUnavailableError, isFirebaseConfigured } from './environment'

let app: FirebaseApp | null = null
let authInstance: Auth | null = null
let dbInstance: Firestore | null = null

function getApp(): FirebaseApp {
  if (!isFirebaseConfigured) throw new BackendUnavailableError()
  if (app) return app

  app = getApps()[0] ?? initializeApp(firebaseConfig as Required<typeof firebaseConfig>)

  // Email/password and anonymous sessions need persistence, but no popup iframe.
  authInstance = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
  })

  if (useEmulators) {
    dbInstance = getFirestore(app)
    connectAuthEmulator(authInstance, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(dbInstance, '127.0.0.1', 8080)
  }

  return app
}

export function getFirebaseAuth(): Auth {
  getApp()
  return authInstance!
}

export function getDb(): Firestore {
  if (!dbInstance) dbInstance = getFirestore(getApp())
  return dbInstance
}
