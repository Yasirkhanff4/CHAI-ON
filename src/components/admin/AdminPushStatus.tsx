import { useEffect, useRef, useState } from 'react'
import { Bell, BellOff } from 'lucide-react'
import { useAuth } from '@/context/authContext'
import {
  disablePushNotifications,
  enablePushNotificationsDetailed,
  refreshPushStatus,
  useAdminPush,
} from '@/lib/pwa/adminPush'
import type { EnablePushFailureReason } from '@/lib/pwa/adminPush'

function failureMessage(reason: EnablePushFailureReason): string {
  switch (reason) {
    case 'blocked':
      return 'Notifications are blocked. Allow them in your browser settings.'
    case 'missing-vapid-key':
      return 'Notifications are not set up yet: the public notification key is missing.'
    case 'missing-config':
      return 'Notifications are not configured for this site yet.'
    case 'service-worker':
      return 'The background notification service did not start. Tap Retry; if it still fails, reload the page.'
    case 'firestore-permission':
      return 'Your account does not have permission to save notification settings. Sign in again as an admin.'
    case 'unsupported':
      return 'This browser does not support notifications.'
    case 'ios-install':
      return 'Install the admin app first (Share, then Add to Home Screen), then enable notifications.'
    case 'not-signed-in':
      return 'Sign in as an admin before turning on notifications.'
    case 'dismissed':
      return 'Notification permission was not granted. Try again when you are ready.'
    default:
      return 'Notifications could not be enabled. Try again.'
  }
}

/** Compact header status for the signed-in admin's push subscription. */
export function AdminPushStatus() {
  const { profile } = useAuth()
  const push = useAdminPush()
  const [menuOpen, setMenuOpen] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const enabled = push.status === 'enabled'

  useEffect(() => {
    void refreshPushStatus()
  }, [profile?.uid])

  useEffect(() => {
    if (!menuOpen) return

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  if (push.status === 'loading') return null

  const label = enabled ? 'Notifications on' : 'Notifications off'

  const handleEnable = async () => {
    setMessage(null)
    setMenuOpen(false)

    const outcome = await enablePushNotificationsDetailed()
    if (outcome.result === 'failed') setMessage(failureMessage(outcome.reason))
  }

  const handleDisable = async () => {
    setMessage(null)
    setMenuOpen(false)
    await disablePushNotifications()
  }

  return (
    <div ref={containerRef} className="relative flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => {
          if (enabled) {
            setMenuOpen((open) => !open)
          } else {
            void handleEnable()
          }
        }}
        disabled={push.busy}
        aria-haspopup={enabled ? 'menu' : undefined}
        aria-expanded={enabled ? menuOpen : undefined}
        title={label}
        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-off-white/20 px-2.5 text-[11.5px] font-medium text-cream/85 transition hover:bg-off-white/10 disabled:opacity-70"
      >
        {enabled ? (
          <Bell className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span className="hidden xl:inline">
          {enabled ? label : push.busy ? 'Enabling…' : label}
        </span>
        <span className="sr-only xl:hidden">{label}</span>
      </button>

      {enabled && menuOpen && (
        <div
          role="menu"
          aria-label="Notification settings"
          className="absolute right-0 top-full z-50 mt-1.5 min-w-36 rounded-lg border border-soft-pink bg-off-white p-1 shadow-card"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              void handleDisable()
            }}
            disabled={push.busy}
            className="flex w-full items-center rounded-md px-2.5 py-2 text-left text-[12px] font-medium text-brand-brown transition hover:bg-cream disabled:opacity-70"
          >
            {push.busy ? 'Turning off…' : 'Turn off'}
          </button>
        </div>
      )}

      {message && (
        <div
          role="alert"
          className="absolute right-0 top-full z-50 mt-1.5 flex w-72 max-w-[calc(100vw-1rem)] items-start gap-2 rounded-lg border border-soft-pink bg-off-white px-3 py-2 text-[11px] leading-relaxed text-brand-brown shadow-card"
        >
          <span className="flex-1">{message}</span>
          <button
            type="button"
            onClick={() => {
              void handleEnable()
            }}
            disabled={push.busy}
            className="shrink-0 rounded-full border border-brand-red/30 px-2.5 py-1 text-[11px] font-semibold text-brand-red transition hover:bg-brand-red/5 disabled:opacity-70"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  )
}
