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

/**
 * Supplies the product catalog from Firestore when it is configured.
 * Until products exist in Firestore the launch catalog keeps the storefront
 * usable, and if the read fails the site still renders rather than going blank.
 */
export function CatalogProvider({ children, enabled }: CatalogProviderProps) {
  const [products, setProducts] = useState<Product[]>(featuredProducts)
  const [usingLaunchCatalog, setUsingLaunchCatalog] = useState(true)
  const [loading, setLoading] = useState(isFirebaseConfigured)
  const [error, setError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    if (!enabled || !isFirebaseConfigured) return

    let disposed = false
    let unsubscribe: (() => void) | undefined
    const onError = (error: unknown) => {
      if (!disposed) {
        setLoading(false)
        setError(describeFirebaseError(error, 'The menu could not be loaded.'))
      }
    }

    void (liveStore() ?? import('@/services/catalog'))
      .then(({ subscribeProducts }) => {
        if (disposed) return
        unsubscribe = subscribeProducts(
          (nextProducts) => {
            setLoading(false)
            setError(null)
            if (nextProducts.length === 0) {
              setProducts(featuredProducts)
              setUsingLaunchCatalog(true)
              return
            }
            setProducts(nextProducts)
            setUsingLaunchCatalog(false)
          },
          onError,
        )
      })
      .catch(onError)

    return () => {
      disposed = true
      unsubscribe?.()
    }
  }, [enabled, reloadToken])

  const refresh = useCallback(() => {
    setLoading(isFirebaseConfigured)
    setReloadToken((token) => token + 1)
  }, [])

  const getProduct = useCallback(
    (productId: string) => products.find((product) => product.id === productId),
    [products],
  )

  const value = useMemo(
    () => ({ products, loading, error, usingLaunchCatalog, refresh, getProduct }),
    [products, loading, error, usingLaunchCatalog, refresh, getProduct],
  )

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
}
