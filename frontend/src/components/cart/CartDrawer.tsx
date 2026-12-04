import { ShoppingBag } from 'lucide-react'

import { CartLineItem, FreeShippingMeter } from '@/components/cart/CartLineItem'
import { ButtonLink } from '@/components/ui/Button'
import { Drawer } from '@/components/ui/Drawer'
import { EmptyState } from '@/components/ui/primitives'
import { useCart } from '@/context/CartContext'
import { formatPKR } from '@/lib/format'

export function CartDrawer() {
  const { cart, isDrawerOpen, closeDrawer } = useCart()
  const empty = cart.items.length === 0

  return (
    <Drawer
      open={isDrawerOpen}
      onClose={closeDrawer}
      title={`Your cart${cart.item_count ? ` (${cart.item_count})` : ''}`}
      footer={
        empty ? undefined : (
          <div className="space-y-4">
            <div className="flex items-baseline justify-between">
              <span className="text-ink-700">Subtotal</span>
              <span className="text-lg font-semibold tabular-nums">{formatPKR(cart.subtotal)}</span>
            </div>
            <p className="text-xs text-ink-500">Delivery is calculated at checkout from your order total.</p>
            <div className="grid grid-cols-2 gap-3" onClick={closeDrawer}>
              <ButtonLink to="/cart" variant="secondary">
                View cart
              </ButtonLink>
              <ButtonLink to="/checkout">Checkout</ButtonLink>
            </div>
          </div>
        )
      }
    >
      {empty ? (
        <EmptyState icon={<ShoppingBag className="size-10" strokeWidth={1.2} />} title="Your cart is empty">
          <p>Discover almonds, dates, gift boxes and more.</p>
          <div className="mt-6" onClick={closeDrawer}>
            <ButtonLink to="/shop">Start shopping</ButtonLink>
          </div>
        </EmptyState>
      ) : (
        <div className="px-6">
          <div className="border-b border-line py-4">
            <FreeShippingMeter
              subtotal={cart.subtotal}
              threshold={cart.free_shipping_threshold}
              remaining={cart.amount_to_free_shipping}
            />
          </div>
          <div className="divide-y divide-line">
            {cart.items.map((line) => (
              <CartLineItem key={line.variant_id} line={line} compact />
            ))}
          </div>
        </div>
      )}
    </Drawer>
  )
}
