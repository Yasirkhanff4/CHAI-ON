import { useCatalog } from '@/context/catalogContext'

export function CatalogNotice() {
  const { error, refresh } = useCatalog()
  return (
    <div role="status" className="rounded-card bg-off-white px-5 py-8 text-center text-sm text-brand-brown shadow-card">
      {error ? (
        <>
          We couldn’t load the menu.{' '}
          <button type="button" className="min-h-10 font-semibold text-brand-red underline" onClick={refresh}>
            Try again
          </button>
        </>
      ) : 'Nothing is available to order right now. Please check back later.'}
    </div>
  )
}
