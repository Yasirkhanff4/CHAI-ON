import { Link } from 'react-router-dom'

type LogoProps = {
  size?: 'sm' | 'md'
  onDark?: boolean
  className?: string
  /** Use a normal browser link so the installed admin app stays in /admin/. */
  external?: boolean
}

export function Logo({ size = 'md', onDark = false, className = '', external = false }: LogoProps) {
  const markSize = size === 'sm' ? 'h-9 w-9' : 'h-10 w-10 sm:h-11 sm:w-11'
  const wordSize = size === 'sm' ? 'text-[14px]' : 'text-[16px] sm:text-[19px]'
  const linkClasses = `group inline-flex shrink-0 items-center gap-2.5 ${className}`

  const content = (
    <>
      <span
        className={[
          'grid shrink-0 place-items-center overflow-hidden rounded-full ring-1 transition duration-300 ease-smooth',
          markSize,
          onDark
            ? 'bg-off-white ring-white/20 group-hover:ring-white/40'
            : 'bg-off-white ring-brand-brown/10 group-hover:ring-brand-red/25',
        ].join(' ')}
      >
        <img
          src="/brand/logo.webp"
          alt=""
          width={720}
          height={690}
          className="h-full w-full object-contain"
        />
      </span>

      <span
        className={[
          'font-sans font-bold leading-none tracking-[0.08em]',
          wordSize,
          onDark ? 'text-off-white' : 'text-brand-brown',
        ].join(' ')}
      >
        CHAY
        <span className={onDark ? 'text-soft-pink' : 'text-brand-red'}>ON</span>
      </span>
    </>
  )

  if (external) {
    return (
      <a
        href="/"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="CHAYON home"
        className={linkClasses}
      >
        {content}
      </a>
    )
  }

  return (
    <Link to="/" aria-label="CHAYON home" className={linkClasses}>
      {content}
    </Link>
  )
}
