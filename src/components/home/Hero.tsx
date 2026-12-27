import { ArrowRight, Banknote, Clock, Truck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Container } from '@/components/ui/Container'
import WhatsAppIcon from '@/components/whatsapp/WhatsAppIcon'
import { buttonClasses } from '@/lib/buttonStyles'
import { buildWhatsAppGreetingUrl } from '@/lib/whatsapp'

const proof = [
  { icon: Clock, label: '15–25 min' },
  { icon: Truck, label: 'Free office delivery' },
  { icon: Banknote, label: 'Cash on delivery' },
]

export function Hero() {
  return (
    <section className="pb-14 pt-5 sm:pb-20 sm:pt-8">
      <Container>
        <div className="overflow-hidden rounded-panel bg-off-white shadow-panel">
          <div className="grid items-stretch lg:grid-cols-[1.04fr_0.96fr]">
            <div className="flex flex-col justify-center px-5 pb-8 pt-9 sm:px-9 sm:pb-10 sm:pt-12 lg:px-12 lg:py-16">
              <p className="flex items-center flex-wrap gap-x-2 gap-y-1 text-[11.5px] font-medium uppercase tracking-[0.08em] sm:tracking-[0.16em] text-brand-brown/80">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-red" aria-hidden="true" />
                <span>G-11 Markaz, Islamabad</span>
                <span className="hidden text-brand-brown/30 sm:inline" aria-hidden="true">
                  /
                </span>
                <span className="normal-case tracking-normal max-[380px]:basis-full max-[380px]:pl-3.5 min-[381px]:max-sm:border-l min-[381px]:max-sm:border-brand-brown/30 min-[381px]:max-sm:pl-2">Open until 11 PM</span>
              </p>

              <h1 className="poster-title mt-5 max-w-xl text-[44px] text-brand-brown sm:text-[58px] lg:text-[66px]">
                Your chai break just got better.
              </h1>

              <p className="mt-5 max-w-md text-[15.5px] leading-relaxed text-brand-brown/80">
                We brew your chai or coffee when you order and bring it to your desk.
                Add nuggets or cake rusk if you’re hungry.
              </p>

              <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <Link to="/menu" className={buttonClasses('primary', 'lg', 'w-full sm:w-auto')}>
                  Browse the menu
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href={buildWhatsAppGreetingUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClasses('secondary', 'lg', 'w-full sm:w-auto')}
                >
                  <WhatsAppIcon className="h-[18px] w-[18px] text-[#1DA851]" />
                  Order on WhatsApp
                </a>
              </div>

              <ul className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-[12px] font-medium text-brand-brown/80">
                {proof.map(({ icon: Icon, label }) => (
                  <li key={label} className="flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5 text-brand-red/80" aria-hidden="true" />
                    {label}
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative m-2 min-h-[280px] overflow-hidden rounded-[1.4rem] bg-cream sm:m-3 sm:min-h-[360px] lg:my-3 lg:ml-0 lg:min-h-[480px]">
              <picture className="contents">
                <source type="image/avif" srcSet="/images/doodh-patti-480.avif 480w, /images/doodh-patti-800.avif 800w, /images/doodh-patti-1000.avif 1000w" sizes="(min-width: 1280px) 564px, (min-width: 1024px) 45vw, (min-width: 640px) calc(100vw - 88px), calc(100vw - 56px)" />
                <img
                  src="/images/doodh-patti.jpg"
                  alt="A warm cup of doodh patti chai on a wooden tray"
                  width={1000}
                  height={1250}
                  fetchPriority="high"
                  className="absolute inset-0 h-full w-full object-cover object-[50%_55%]"
                />
              </picture>
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-[1.4rem] ring-1 ring-inset ring-brand-brown/5"
              />
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
