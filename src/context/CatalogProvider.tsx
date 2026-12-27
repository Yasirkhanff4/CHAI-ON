import { liveStore } from '@/services/liveStore'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { CatalogContext } from '@/context/catalogContext'
import { featuredProducts } from '@/data/menu'
import { isFirebaseConfigured } from '@/lib/firebase/environment'
import { describeFirebaseError } from '@/lib/firebase/errors'
import type { Product } from '@/types'

type CatalogProviderProps = {
  enabled: boolean
  children: ReactNode
}

// Only an unconfigured local dev server may display the sample catalog.
const localPreview = import.meta.env.DEV && !isFirebaseConfigured

export function CatalogProvider({ children, enabled }: CatalogProviderProps) {
  const [products, setProducts] = useState<Product[]>(localPreview ? featuredProducts : [])
  const [loading, setLoading] = useState(isFirebaseConfigured)
  const [error, setError] = useState<string | null>(
    isFirebaseConfigured || localPreview ? null : 'Menu unavailable',
  )
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    if (!enabled || !isFirebaseConfigured) return

    let disposed = false
    let unsubscribe: (() => void) | undefined
    // Firestore may keep reconnecting without reporting a terminal error.
    // Keep listening so a late server snapshot can recover the storefront.
    const timeout = window.setTimeout(() => {
      setLoading(false)
      setError('The menu is taking longer than expected.')
    }, 15000)
    const onError = (error: unknown) => {
      window.clearTimeout(timeout)
      if (!disposed) {
        setLoading(false)
        setProducts([])
        setError(describeFirebaseError(error, 'The menu could not be loaded.'))
      }
    }

    void (liveStore() ?? import('@/services/catalog'))
      .then(({ subscribeProducts }) => {
        if (disposed) return
        unsubscribe = subscribeProducts(
          (nextProducts) => {
            window.clearTimeout(timeout)
            setLoading(false)
            setError(null)
            // An empty server snapshot is authoritative too.
            setProducts(nextProducts.filter(product => product.isAvailable))
          },
          onError,
        )
      })
      .catch(onError)

    return () => {
      window.clearTimeout(timeout)
      disposed = true
      unsubscribe?.()
    }
  }, [enabled, reloadToken])

  const refresh = useCallback(() => {
    if (!isFirebaseConfigured) return
    setError(null)
    setLoading(true)
    setReloadToken((token) => token + 1)
  }, [])

  const getProduct = useCallback(
    (productId: string) => products.find((product) => product.id === productId),
    [products],
  )

  const value = useMemo(
    () => ({ products, loading, error, refresh, getProduct }),
    [products, loading, error, refresh, getProduct],
  )

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
}
