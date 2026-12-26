import { useState } from 'react'
import { DeliveryDetailsDialog } from '@/components/whatsapp/DeliveryDetailsDialog'
import WhatsAppIcon from '@/components/whatsapp/WhatsAppIcon'
import { useCatalog } from '@/context/catalogContext'
import { useStoreSettings } from '@/context/settingsContext'
import { useCart } from '@/context/cartContext'
import { buttonClasses } from '@/lib/buttonStyles'
import type { ButtonSize, ButtonVariant } from '@/lib/buttonStyles'

type WhatsAppOrderButtonProps = {
  variant?: ButtonVariant
  size?: ButtonSize
  label?: string
  className?: string
  iconClassName?: string
}

/**
 * Cart WhatsApp button. It opens the delivery details dialog first, and only
 * the dialog's "Send on WhatsApp" button opens a chat with the cart.
 */
export function WhatsAppOrderButton({
  variant = 'secondary',
  size = 'md',
  label = 'Order on WhatsApp',
  className = '',
  iconClassName = 'h-4 w-4 shrink-0',
}: WhatsAppOrderButtonProps) {
  const { items } = useCart()
  const [open, setOpen] = useState(false)
  const empty = items.length === 0
  const catalog = useCatalog()
  const store = useStoreSettings()

  return (
    <>
      <button
        type="button"
        onClick={event => {
          // WebKit does not focus a button on pointer activation. Give the
          // native dialog an explicit return target before showModal().
          event.currentTarget.focus({ preventScroll: true })
          setOpen(true)
        }}
        disabled={empty || catalog.loading || store.loading}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={buttonClasses(variant, size, className)}
      >
        <WhatsAppIcon className={iconClassName} />
        {empty ? 'Add items to your cart first' : label}
      </button>

      {open && <DeliveryDetailsDialog onClose={() => setOpen(false)} />}
    </>
  )
}
