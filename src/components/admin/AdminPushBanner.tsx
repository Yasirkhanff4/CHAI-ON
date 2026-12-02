import { useEffect, useState } from 'react'
import { Bell, BellOff, X } from 'lucide-react'
import { useAuth } from '@/context/authContext'
import {
  dismissPushBanner,
  enablePushNotifications,
  refreshPushStatus,
  useAdminPush,
} from '@/lib/pwa/adminPush'

/**
 * Prompt for new-order push notifications. Only admins see it, and only on the
 * dashboard and orders pages.
 */
export function AdminPushBanner() {
  const { isAdmin, profile } = useAuth()
  const push = useAdminPush()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isAdmin) void refreshPushStatus()
  }, [isAdmin, profile?.uid])

  if (!isAdmin) return null
  if (push.dismissed) return null
  if (push.status === 'loading' || push.status === 'unsupported' || push.status === 'enabled') {
    return null
  }

  const blocked = push.status === 'blocked'
  const needsInstall = push.status === 'ios-install'
  const canEnable = !blocked && !needsInstall

  const handleEnable = async () => {
    setError(null)
    const result = await enablePushNotifications()
    if (result === 'failed') setError('Notifications could not be enabled. Try again.')
  }

  return (
    <section
      aria-label="Order notifications"
      className="mb-5 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-soft-pink bg-off-white px-4 py-3.5 shadow-card"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-red/10 text-brand-red">
          {blocked ? (
            <BellOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Bell className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold leading-snug text-brand-brown">
            Get notified about new orders
          </p>
          <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-brand-brown/65">
            {blocked
              ? 'Notifications are blocked. Allow them in your browser settings.'
              : needsInstall
                ? 'Install the admin app first (Share, then Add to Home Screen), then enable notifications.'
                : 'Turn on notifications to hear about new orders even when this app is closed.'}
          </p>
          {error && (
            <p role="alert" className="mt-1.5 text-[11.5px] text-brand-red">
              {error}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 self-center">
        {canEnable && (
          <button
            type="button"
            onClick={() => {
              void handleEnable()
            }}
            disabled={push.busy}
            className="inline-flex min-h-9 items-center justify-center rounded-full bg-brand-red px-4 text-[12.5px] font-semibold text-white transition hover:bg-brand-maroon disabled:opacity-70"
          >
            {push.busy ? 'Enabling…' : 'Enable notifications'}
          </button>
        )}
        <button
          type="button"
          aria-label="Close notification prompt"
          onClick={dismissPushBanner}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-brand-brown/45 transition hover:bg-cream hover:text-brand-brown"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  )
}
