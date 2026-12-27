import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CatalogNotice } from '@/components/menu/CatalogNotice'
import { TeaCard } from '@/components/home/TeaCard'
import { buttonClasses } from '@/lib/buttonStyles'
import { Container } from '@/components/ui/Container'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { useCatalog } from '@/context/catalogContext'

/**
 * When the live catalog has fewer than four items, the leftover grid space
 * becomes a menu link instead of an empty gap.
 */
const promoSpan: Record<number, string> = {
  1: 'sm:col-span-1 lg:col-span-1',
  2: 'sm:col-span-2 lg:col-span-2',
  3: 'sm:col-span-2 lg:col-span-3',
  4: 'sm:col-span-2 lg:col-span-4',
}

export function PopularTeas() {
  const { products, loading } = useCatalog()
  const featured = products.slice(0, 4)
  const remaining = 4 - featured.length

  return (
    <section id="menu-preview" className="py-10 sm:py-14">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-5">
          <SectionHeading
            eyebrow="CHAYON"
            title="On the menu today"
            description="See what’s available to order right now."
          />
          <Link
            to="/menu"
            className={buttonClasses('secondary', 'md', 'hidden sm:inline-flex')}
          >
            Full menu
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4" aria-busy={loading}>
          {loading && (
            <>
              <span role="status" className="sr-only">Loading the menu…</span>
              {[0, 1].map(key => (
                <div key={key} aria-hidden="true" className="rounded-card bg-off-white p-2 shadow-card">
                  <div className="aspect-[4/3] rounded-[0.95rem] bg-soft-pink/20" />
                  <div className="mx-3 mt-5 h-4 w-1/2 rounded bg-soft-pink/30" />
                  <div className="mx-3 mb-20 mt-3 h-3 w-3/4 rounded bg-soft-pink/20" />
                </div>
              ))}
              <div aria-hidden="true" className="min-h-44 rounded-card bg-soft-pink/20 sm:col-span-2" />
            </>
          )}
          {!loading && !featured.length && (
            <div className="col-span-full"><CatalogNotice /></div>
          )}
          {featured.map((product) => (
            <TeaCard key={product.id} product={product} />
          ))}

          {remaining > 0 && featured.length > 0 && (
            <Link
              to="/menu"
              className={[
                'group relative flex min-h-44 flex-col justify-between gap-5 lg:justify-center lg:gap-8 overflow-hidden rounded-card bg-off-white p-6 shadow-card transition duration-150 ease-smooth hover:-translate-y-1 hover:shadow-lift',
                promoSpan[remaining] ?? '',
              ].join(' ')}
            >
              <div className="flex items-start justify-between gap-6">
                <div>
                  <span className="eyebrow text-brand-red">The full menu</span>
                  <p className="poster-title mt-3 text-[32px] leading-[0.92] text-brand-brown">
                    Ordering for<br /> the team?
                  </p>
                </div>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-red text-white transition duration-150 ease-smooth group-hover:bg-brand-maroon">
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              <p className="max-w-[32ch] text-[13px] leading-relaxed text-brand-brown/80">
                Add everyone’s chai to one order and pay together on delivery.
              </p>
            </Link>
          )}
        </div>

        {remaining === 0 && (
          <Link
            to="/menu"
            className={buttonClasses('secondary', 'md', 'mt-5 w-full sm:hidden')}
          >
            Full menu
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </Container>
    </section>
  )
}
