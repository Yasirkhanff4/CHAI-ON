import { useState } from 'react'
import { Download, X } from 'lucide-react'
import {
  dismissInstallPrompt,
  requestInstall,
  useInstallPrompt,
} from '@/lib/pwa/installPrompt'

export function InstallAdminToast() {
  const install = useInstallPrompt()
  const [showIosHint, setShowIosHint] = useState(false)

  if (!install.canInstall || install.installed || install.dismissed) return null

  const handleInstall = async () => {
    const result = await requestInstall()
    if (result === 'manual') setShowIosHint(true)
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[22rem] sm:px-0 sm:pb-0">
      <div
        role="status"
        className="pointer-events-auto rounded-card border border-brand-brown/10 bg-off-white p-4 shadow-lift"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-red/10 text-brand-red">
              <Download className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold leading-snug text-brand-brown">
                Install CHAYON Admin
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-brand-brown/65">
                {install.deviceType === 'mobile'
                  ? 'Install the admin app on your phone to open your orders in one tap.'
                  : 'Install the admin app on your computer to open your orders in one click.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={dismissInstallPrompt}
            className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-brand-brown/45 transition hover:bg-cream hover:text-brand-brown"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {install.iosSafari && showIosHint && (
          <p className="mt-3 rounded-xl bg-cream px-3 py-2 text-[11.5px] leading-relaxed text-brand-brown/75">
            Tap the Share button, then Add to Home Screen.
          </p>
        )}

        <div className="mt-3">
          <button
            type="button"
            onClick={() => {
              void handleInstall()
            }}
            className="inline-flex min-h-9 items-center justify-center rounded-full bg-brand-red px-4 text-[12.5px] font-semibold text-white transition hover:bg-brand-maroon"
          >
            {install.iosSafari ? 'How to install' : 'Install'}
          </button>
        </div>
      </div>
    </div>
  )
}
