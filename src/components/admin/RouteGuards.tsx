import type { ReactNode } from 'react'
import { AlertTriangle, Loader2, ShieldOff } from 'lucide-react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Container } from '@/components/ui/Container'
import { useAuth } from '@/context/authContext'
import { buttonClasses } from '@/lib/buttonStyles'

type GuardProps = {
  children: ReactNode
}

function CenteredCard({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <section className="py-16">
      <Container>
        <div className="mx-auto max-w-lg rounded-xl border border-soft-pink/80 bg-off-white px-6 py-10 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-soft-pink text-brand-red">
            {icon}
          </span>
          <h1 className="mt-4 font-bold text-[26px] leading-tight text-brand-brown">{title}</h1>
          <p className="mt-3 text-[13.5px] leading-relaxed text-brand-brown/70">{description}</p>
          {action && <div className="mt-6">{action}</div>}
        </div>
      </Container>
    </section>
  )
}

/** Requires a signed-in admin or delivery staff account. */
export function RequireStaff({ children }: GuardProps) {
  const { status, profile, isAdmin, isDeliveryStaff } = useAuth()
  const location = useLocation()

  if (status === 'unconfigured') {
    return (
      <CenteredCard
        icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}
        title="Admin panel not configured"
        description="Add the Firebase environment variables (see DEPLOYMENT.md) and deploy the Cloud Functions to enable the admin panel."
        action={
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses('secondary', 'md')}
          >
            Back to the site
          </a>
        }
      />
    )
  }

  if (status === 'loading') {
    return (
      <CenteredCard
        icon={<Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
        title="Checking access…"
        description="Verifying your staff session."
      />
    )
  }

  if (!profile) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  }

  if (!isAdmin && !isDeliveryStaff) {
    return (
      <CenteredCard
        icon={<ShieldOff className="h-5 w-5" aria-hidden="true" />}
        title="Staff access only"
        description="This account is a customer account. Admin access is granted by CHAYON with Firebase custom claims. There is no public admin registration."
        action={
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses('secondary', 'md')}
          >
            Back to the site
          </a>
        }
      />
    )
  }

  return <>{children}</>
}

/** Admin-only routes (dashboard, products, settings). */
export function RequireAdmin({ children }: GuardProps) {
  const { isAdmin, status } = useAuth()

  if (status === 'ready' && !isAdmin) {
    return (
      <CenteredCard
        icon={<ShieldOff className="h-5 w-5" aria-hidden="true" />}
        title="Admins only"
        description="Delivery staff can see assigned deliveries and update their status, but not sales figures, products or settings."
        action={
          <Link to="/admin/orders" className={buttonClasses('primary', 'md')}>
            Go to orders
          </Link>
        }
      />
    )
  }

  return <>{children}</>
}
