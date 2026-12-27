import { liveStore } from '@/services/liveStore'
import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { SettingsContext } from '@/context/settingsContext'
import { DEFAULT_STORE_SETTINGS } from '@/data/settings'
import type { StoreSettings } from '@/data/settings'
import { isFirebaseConfigured } from '@/lib/firebase/environment'

type SettingsProviderProps = {
  enabled: boolean
  children: ReactNode
}

/** Storefront settings managed from the admin panel. Falls back to defaults. */
export function SettingsProvider({ children, enabled }: SettingsProviderProps) {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS)
  const [loading, setLoading] = useState(isFirebaseConfigured)
  const [isDefault, setIsDefault] = useState(true)

  useEffect(() => {
    if (!enabled || !isFirebaseConfigured) return

    let disposed = false
    let unsubscribe: (() => void) | undefined
    const onError = () => {
      if (!disposed) {
        setLoading(false)
      }
    }

    void (liveStore() ?? import('@/services/settings'))
      .then(({ subscribeSettings }) => {
        if (disposed) return
        unsubscribe = subscribeSettings(
          (next) => {
            setSettings(next)
            setIsDefault(false)
            setLoading(false)
          },
          onError,
        )
      })
      .catch(onError)

    return () => {
      disposed = true
      unsubscribe?.()
    }
  }, [enabled])

  const value = useMemo(() => ({ settings, loading, isDefault }), [settings, loading, isDefault])

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}
