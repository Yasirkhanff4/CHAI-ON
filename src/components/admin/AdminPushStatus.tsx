import { useEffect } from 'react'
import { Bell, BellOff } from 'lucide-react'
import { useAuth } from '@/context/authContext'
import {
  disablePushNotifications,
  refreshPushStatus,
  useAdminPush,
} from '@/lib/pwa/adminPush'

/** Compact header status for the signed-in admin's push subscription. */
export function AdminPushStatus() {
  const { profile } = useAuth()
  const push = useAdminPush()

  useEffect(() => {
    void refreshPushStatus()
  }, [profile?.uid])

  if (push.status === 'loading') return null

  const enabled = push.status === 'enabled'
  const label =
    push.status === 'blocked' ? 'Notifications blocked' : enabled ? 'Notifications on' : 'Notifications off'

  return (
    <div className="flex items-center gap-1.5">
      <span
        title={label}
        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-off-white/20 px-2.5 text-[11.5px] font-medium text-cream/85"
      >
        {enabled ? (
          <Bell className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span className="hidden xl:inline">{label}</span>
        <span className="sr-only xl:hidden">{label}</span>
      </span>

      {enabled && (
        <button
          type="button"
          onClick={() => {
            void disablePushNotifications()
          }}
          disabled={push.busy}
          className="inline-flex h-9 items-center rounded-full border border-off-white/20 px-3 text-[12px] font-medium text-cream transition hover:bg-off-white/10 disabled:opacity-70"
        >
          Turn off
        </button>
      )}
    </div>
  )
}
