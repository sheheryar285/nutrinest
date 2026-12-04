import { AlertTriangle, Lock, ShoppingBag } from 'lucide-react'

import { CartLineItem, FreeShippingMeter } from '@/components/cart/CartLineItem'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState, Spinner } from '@/components/ui/primitives'
import { useCart } from '@/context/CartContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { formatPKR } from '@/lib/format'
import type { Cart } from '@/types/api'

export function OrderTotals({ cart, discount }: { cart: Pick<Cart, 'subtotal' | 'shipping_fee' | 'total'>; discount?: string }) {
  const total = discount ? Number(cart.total) - Number(discount) : Number(cart.total)
  return (
    <dl className="space-y-3 text-sm">
      <div className="flex justify-between">
        <dt className="text-ink-700">Subtotal</dt>
        <dd className="tabular-nums" data-testid="summary-subtotal">{formatPKR(cart.subtotal)}</dd>
      </div>
      {discount && Number(discount) > 0 && (
        <div className="flex justify-between text-forest-700">
          <dt>Discount</dt>
          <dd className="tabular-nums">−{formatPKR(discount)}</dd>
        </div>
      )}
      <div className="flex justify-between">
        <dt className="text-ink-700">Delivery</dt>
        <dd className="tabular-nums" data-testid="summary-shipping">
          {Number(cart.shipping_fee) === 0 ? <span className="font-medium text-forest-700">Free</span> : formatPKR(cart.shipping_fee)}
        </dd>
      </div>
      <div className="flex items-baseline justify-between border-t border-line pt-4">
        <dt className="font-medium text-forest-900">Total</dt>
        <dd className="text-xl font-semibold text-forest-900 tabular-nums" data-testid="summary-total">
          {formatPKR(total)}
        </dd>
      </div>
    </dl>
  )
}

export function CartPage() {
  useDocumentTitle('Your cart')
  const { cart, isLoading } = useCart()

  if (isLoading) return <Spinner />

  if (cart.items.length === 0) {
    return (
      <div className="container-page py-12">
        <EmptyState
          icon={<ShoppingBag className="size-12" strokeWidth={1.1} />}
          title="Your cart is empty"
          action={<ButtonLink to="/shop">Continue shopping</ButtonLink>}
        >
          Looks like you haven't added anything yet. Our best sellers are a good place to start.
        </EmptyState>
      </div>
    )
  }

  return (
    <div className="container-page py-12 sm:py-16">
      <h1 className="text-4xl sm:text-5xl">Your cart</h1>
      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_380px]">
        <section aria-label="Cart items">
          <div className="border-b border-line pb-5">
            <FreeShippingMeter subtotal={cart.subtotal} threshold={cart.free_shipping_threshold} remaining={cart.amount_to_free_shipping} />
          </div>
          <div className="divide-y divide-line">
            {cart.items.map((line) => (
              <CartLineItem key={line.variant_id} line={line} />
            ))}
          </div>
        </section>
        <aside className="h-fit rounded-xs border border-line bg-white p-7 lg:sticky lg:top-36">
          <h2 className="mb-6 text-2xl">Order summary</h2>
          <OrderTotals cart={cart} />
          {cart.has_issues && (
            <p className="mt-5 flex gap-2 rounded-xs bg-danger-50 p-3 text-sm text-danger-600" role="alert">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" /> Some items need attention before you can check out.
            </p>
          )}
          <ButtonLink to="/checkout" size="lg" className={`mt-6 w-full ${cart.has_issues ? 'pointer-events-none opacity-50' : ''}`}>
            <Lock className="size-4" aria-hidden /> Proceed to checkout
          </ButtonLink>
          <p className="mt-4 text-center text-xs text-ink-500">Cash on Delivery available · Prices in PKR</p>
        </aside>
      </div>
    </div>
  )
}
