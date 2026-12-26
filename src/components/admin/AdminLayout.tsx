import { useEffect, useState } from 'react'
import {
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Package,
  Settings,
  Truck,
  ExternalLink,
} from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AdminPwaSetup } from '@/components/admin/AdminPwaSetup'
import { AdminPushStatus } from '@/components/admin/AdminPushStatus'
import { Logo } from '@/components/brand/Logo'
import { NewOrderAlerts } from '@/components/admin/NewOrderAlerts'
import { RequireStaff } from '@/components/admin/RouteGuards'
import { Container } from '@/components/ui/Container'
import { useAuth } from '@/context/authContext'
import { requestInstall, useInstallPrompt } from '@/lib/pwa/installPrompt'

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super admin',
  ADMIN: 'Admin',
  DELIVERY_STAFF: 'Delivery staff',
}

export function AdminLayout() {
  const { profile, isAdmin, isDeliveryStaff, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const install = useInstallPrompt()
  const [showIosInstallHint, setShowIosInstallHint] = useState(false)

  useEffect(() => {
    if (pathname === '/admin') {
      navigate('/admin/', { replace: true })
    }
  }, [navigate, pathname])

  const links = [
    ...(isAdmin ? [{ label: 'Dashboard', to: '/admin/', icon: LayoutDashboard, end: true }] : []),
    { label: 'Orders', to: '/admin/orders', icon: ClipboardList, end: false },
    { label: 'Delivery', to: '/admin/delivery', icon: Truck, end: false },
    ...(isAdmin ? [{ label: 'Products', to: '/admin/products', icon: Package, end: false }] : []),
    ...(isAdmin ? [{ label: 'Settings', to: '/admin/settings', icon: Settings, end: false }] : []),
  ]

  const showInstallLink = install.canInstall && install.dismissed && !install.installed

  const handleLogout = async () => {
    await logout()
    navigate('/admin/login', { replace: true })
  }

  const handleInstallLink = async () => {
    const result = await requestInstall()
    if (result === 'manual') setShowIosInstallHint(true)
  }

  return (
    <RequireStaff>
      <div className="min-h-screen bg-cream">
        <AdminPwaSetup />
        <header className="border-b border-brand-brown/10 bg-brand-maroon text-cream">
          <Container className="flex h-16 items-center justify-between gap-1 sm:gap-4">
            <div className="flex items-center gap-4">
              <Logo onDark size="sm" external />
              <span className="hidden rounded-full bg-off-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-cream/80 sm:inline">
                Admin
              </span>
            </div>

            <div className="flex items-center gap-1 sm:gap-3">
              {isAdmin && <NewOrderAlerts />}
              {isAdmin && <AdminPushStatus />}
              <span className="hidden text-right text-[11px] leading-tight text-cream/70 sm:block">
                {profile?.name}
                <br />
                <span className="text-[10px] uppercase tracking-[0.12em] text-soft-pink">
                  {ROLE_LABELS[profile?.role ?? ''] ?? 'Staff'}
                </span>
              </span>
              <a
                href="/"
                aria-label="View site"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-off-white/20 px-3 text-[12px] font-medium text-cream transition hover:bg-off-white/10"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">View site</span>
              </a>
              <button
                type="button"
                aria-label="Sign out"
                onClick={handleLogout}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-off-white/20 px-3 text-[12px] font-medium text-cream transition hover:bg-off-white/10"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          </Container>
        </header>

        <div className="border-b border-brand-brown/10 bg-off-white">
          <Container>
            <nav aria-label="Admin sections" className="-mx-1 flex gap-1 overflow-x-auto py-2">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) =>
                    [
                      'inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-[12.5px] font-medium transition',
                      isActive
                        ? 'bg-brand-red text-off-white'
                        : 'text-brand-brown/70 hover:bg-soft-pink/70 hover:text-brand-brown',
                    ].join(' ')
                  }
                >
                  <link.icon className="h-4 w-4" aria-hidden="true" />
                  {link.label}
                </NavLink>
              ))}
              {showInstallLink && (
                <button
                  type="button"
                  onClick={() => {
                    void handleInstallLink()
                  }}
                  className="ml-auto inline-flex shrink-0 items-center rounded-full px-3.5 py-2 text-[12px] font-medium text-brand-red transition hover:bg-soft-pink/70"
                >
                  Install app
                </button>
              )}
            </nav>
          </Container>
        </div>

        {showIosInstallHint && (
          <div
            role="status"
            className="border-b border-soft-pink/50 bg-cream px-5 py-2 text-center text-[11.5px] text-brand-brown/80"
          >
            Tap the Share button, then Add to Home Screen.
          </div>
        )}

        {isDeliveryStaff && (
          <p className="border-b border-soft-pink/50 bg-cream px-5 py-2 text-center text-[11.5px] text-brand-brown/80">
            Delivery account: you only see orders assigned to you.
          </p>
        )}

        <main id="main" className="py-6 sm:py-8">
          <Outlet />
        </main>
      </div>
    </RequireStaff>
  )
}
