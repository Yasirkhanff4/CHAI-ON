import { doc, getDoc, onSnapshot } from 'firebase/firestore'
import { DEFAULT_STORE_SETTINGS } from '@/data/settings'
import type { StoreSettings } from '@/data/settings'
import { getDb, isFirebaseConfigured } from '@/lib/firebase/config'

import { mapSettings } from './publicData'
export { mapSettings } from './publicData'

export const SETTINGS_DOC_PATH = 'settings/store'

/** Live storefront settings; falls back to launch defaults if unavailable. */
export function subscribeSettings(
  onSettings: (settings: StoreSettings) => void,
  onError: (error: unknown) => void,
): () => void {
  if (!isFirebaseConfigured) return () => {}

  return onSnapshot(
    doc(getDb(), SETTINGS_DOC_PATH),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (snapshot.metadata.fromCache) {
        if (!navigator.onLine) onError(new Error('Offline'))
        return
      }
      if (snapshot.metadata.hasPendingWrites) return
      if (!snapshot.exists()) {
        onError(new Error('Missing store settings'))
        return
      }
      onSettings(mapSettings(snapshot.data() as Record<string, unknown>))
    },
    (error) => onError(error),
  )
}

export async function fetchSettings(): Promise<StoreSettings> {
  if (!isFirebaseConfigured) return DEFAULT_STORE_SETTINGS

  const snapshot = await getDoc(doc(getDb(), SETTINGS_DOC_PATH))
  if (!snapshot.exists()) return DEFAULT_STORE_SETTINGS
  return mapSettings(snapshot.data() as Record<string, unknown>)
}
