import { useEffect, useState } from 'react'
import { Banknote, Clock, Truck } from 'lucide-react'
import { CatalogNotice } from '@/components/menu/CatalogNotice'
import { MenuProductCard } from '@/components/menu/MenuProductCard'
import { Container } from '@/components/ui/Container'
import { PageIntro } from '@/components/ui/PageIntro'
import { useCatalog } from '@/context/catalogContext'
import { useStoreSettings } from '@/context/settingsContext'
import { categoryForProduct, MENU_CATEGORIES } from '@/data/menu'
import type { MenuCategory } from '@/data/menu'
import { business } from '@/data/site'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

const perks = [
  {
    icon: Clock,
    title: 'Brewed to order',
    description: 'Choose sugar and strength per cup.',
  },
  {
    icon: Truck,
    title: 'Office delivery',
    description: `Delivered across ${business.deliveryArea}.`,
  },
  {
    icon: Banknote,
    title: 'Cash on delivery',
    description: 'Pay when your order arrives.',
  },
]

export function MenuPage() {
  useDocumentTitle('Menu | CHAYON')
  const { products, loading } = useCatalog()
  const { settings } = useStoreSettings()
  const [selected, setCategory] = useState<MenuCategory>()

  const grouped = products.reduce<Record<MenuCategory, typeof products>>(
    (groups, product) => {
      groups[categoryForProduct(product)].push(product)
      return groups
    },
    { Chai: [], Coffee: [], Bites: [], Combos: [] },
  )
  const categories = MENU_CATEGORIES.filter(name => grouped[name].length > 0)
  const category = selected && categories.includes(selected) ? selected : categories[0]
  // Forget a removed selection so it won't take focus when restocked.
  if (selected && selected !== category) setCategory(category)
  const visible = category ? grouped[category] : []

  // Keep the chat shortcut clear of the sugar, strength and Add controls.
  useEffect(() => {
    const chat = document.querySelector<HTMLElement>('.floating-chat')
    if (!chat || loading || !('IntersectionObserver' in window)) return

    const forms = document.querySelectorAll('#menu-items form')
    const overlaps = new Set<Element>()
    let observer: IntersectionObserver
    const observe = () => {
      observer?.disconnect()
      overlaps.clear()
      const { top, bottom, left } = chat.getBoundingClientRect()
      const rootMargin = [-top, 0, bottom - window.innerHeight, -left]
        .map(value => Math.round(value) + 'px')
        .join(' ')
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) overlaps.add(entry.target)
          else overlaps.delete(entry.target)
        }
        chat.style.visibility = overlaps.size ? 'hidden' : ''
      }, { rootMargin })
      forms.forEach(form => observer.observe(form))
    }
    observe()
    window.addEventListener('resize', observe)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', observe)
      chat.style.visibility = ''
    }
  }, [category, loading, products])

  return (
    <>
      <PageIntro
        eyebrow="Menu"
        title="What would you like?"
        description="Ordering for a few people? You can customise each cup separately."
      />

      <section aria-label="Menu" className="pt-4 sm:pb-12 sm:pt-7">
        <Container>
          {loading ? (
            <div role="status">
              <span className="sr-only">Loading the menu…</span>
              <div aria-hidden="true" className="mb-4 flex h-[69px] items-center lg:mb-6 lg:h-12">
                <div className="h-12 w-24 rounded-full bg-soft-pink/25" />
              </div>
              <div className="grid gap-4 md:grid-cols-2 lg:gap-6" aria-hidden="true">
                {[0, 1].map(key => (
                  <div key={key} className="rounded-card bg-off-white p-2 shadow-card">
                    <div className="aspect-[16/10] rounded-[0.95rem] bg-soft-pink/20" />
                    <div className="mx-3 mt-5 h-5 w-2/5 rounded bg-soft-pink/30" />
                    <div className="mx-3 mb-64 mt-3 h-3 w-3/4 rounded bg-soft-pink/20" />
                  </div>
                ))}
              </div>
            </div>
          ) : category ? (
            <>
              <div
                role="tablist"
                aria-label="Menu categories"
                className="no-scrollbar sticky top-[104px] z-20 -mx-5 mb-4 flex overflow-x-auto border-b border-brand-brown/10 bg-cream/95 px-5 py-2.5 backdrop-blur-xl sm:-mx-8 sm:px-8 lg:static lg:mx-0 lg:mb-6 lg:border-0 lg:bg-transparent lg:px-0 lg:py-0 lg:backdrop-blur-none"
              >
                <div className="inline-flex items-center gap-1 rounded-full bg-brand-brown/[0.05] p-1">
                  {categories.map((name) => {
                    const active = category === name
                    return (
                      <button
                        key={name}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        tabIndex={active ? 0 : -1}
                        id={'tab-' + name}
                        aria-controls="menu-items"
                        onKeyDown={(event) => {
                          const index = categories.indexOf(name)
                          const count = categories.length
                          const next = {
                            ArrowRight: (index + 1) % count,
                            ArrowLeft: (index + count - 1) % count,
                            Home: 0,
                            End: count - 1,
                          }[event.key]
                          if (next === undefined) return
                          event.preventDefault()
                          setCategory(categories[next])
                          document.getElementById('tab-' + categories[next])?.focus()
                        }}
                        onClick={() => setCategory(name)}
                        className={[
                          'inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] transition duration-150 ease-smooth sm:px-4',
                          active
                            ? 'bg-off-white font-semibold text-brand-red shadow-card'
                            : 'font-medium text-brand-brown/80 hover:text-brand-brown',
                        ].join(' ')}
                      >
                        {name}
                        <span
                          className={
                            active
                              ? 'text-[11px] tabular-nums text-brand-red/95'
                              : 'text-[11px] tabular-nums text-brand-brown/80'
                          }
                        >
                          {grouped[name].length}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
              <div id="menu-items" role="tabpanel" aria-labelledby={'tab-' + category}>
                <div className="grid gap-4 md:grid-cols-2 lg:gap-6">
                  {visible.map((product, index) => (
                    <MenuProductCard key={product.id} product={product} priority={index === 0} />
                  ))}
                </div>
              </div>
            </>
          ) : <CatalogNotice />}

          <ul className="mt-7 grid gap-5 border-t border-brand-brown/10 pt-6 sm:grid-cols-3">
            {perks.map((perk) => (
              <li key={perk.title} className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-red/[0.06] text-brand-red">
                  <perk.icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[13px] font-semibold text-brand-brown">{perk.title}</p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-brand-brown/80">
                    {perk.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <p className="mt-6 text-[12.5px] leading-relaxed text-brand-brown/80">
            Prices are in Pakistani Rupees.
            {settings.deliveryCharge === 0
              ? ' Delivery is free within the delivery area.'
              : ` Delivery is Rs ${settings.deliveryCharge}.`}{' '}
            Call{' '}
            <a
              href={business.phoneHref}
              className="font-semibold text-brand-red transition-colors hover:text-brand-maroon"
            >
              {business.phoneDisplay}
            </a>{' '}
            for bulk office orders.
          </p>
        </Container>
      </section>
    </>
  )
}
