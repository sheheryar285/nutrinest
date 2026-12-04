import clsx from 'clsx'
import { Check } from 'lucide-react'
import { Link } from 'react-router'

import { Badge } from '@/components/ui/primitives'
import {
  formatDate,
  formatPhone,
  formatPKR,
  ORDER_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
} from '@/lib/format'
import type { Order, OrderStatus } from '@/types/api'

const STEPS: OrderStatus[] = ['pending', 'confirmed', 'processing', 'shipped', 'delivered']

export function StatusBadge({ status }: { status: OrderStatus }) {
  const tone =
    status === 'delivered' ? 'forest' : status === 'cancelled' ? 'danger' : status === 'pending' ? 'gold' : 'neutral'
  return <Badge tone={tone}>{ORDER_STATUS_LABEL[status]}</Badge>
}

export function OrderProgress({ status }: { status: OrderStatus }) {
  if (status === 'cancelled') {
    return <p className="rounded-xs bg-danger-50 px-4 py-3 text-sm text-danger-600">This order was cancelled.</p>
  }
  const current = STEPS.indexOf(status)
  return (
    <ol className="grid grid-cols-5 gap-2" aria-label="Order progress">
      {STEPS.map((step, i) => {
        const done = i <= current
        return (
          <li key={step} className="flex flex-col items-center gap-2 text-center" aria-current={i === current ? 'step' : undefined}>
            <span className="relative flex w-full items-center justify-center">
              {i > 0 && (
                <span className={clsx('absolute right-1/2 h-px w-full', i <= current ? 'bg-forest-700' : 'bg-line')} aria-hidden />
              )}
              <span
                className={clsx(
                  'relative grid size-7 place-items-center rounded-full border text-xs',
                  done ? 'border-forest-700 bg-forest-700 text-ivory' : 'border-line bg-white text-ink-400',
                )}
              >
                {done ? <Check className="size-3.5" /> : i + 1}
              </span>
            </span>
            <span className={clsx('text-[0.72rem] sm:text-xs', done ? 'font-medium text-forest-900' : 'text-ink-400')}>
              {ORDER_STATUS_LABEL[step]}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

export function OrderDetails({ order }: { order: Order }) {
  return (
    <div className="grid gap-10 lg:grid-cols-[1.6fr_1fr]">
      <section aria-label="Items">
        <ul className="divide-y divide-line border-y border-line">
          {order.items.map((item) => (
            <li key={item.id} className="flex gap-4 py-4">
              <div className="size-16 shrink-0 overflow-hidden rounded-xs bg-cream-100">
                {item.image_url_snapshot && <img src={item.image_url_snapshot} alt="" className="size-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                {item.product_slug_snapshot ? (
                  <Link to={`/product/${item.product_slug_snapshot}`} className="font-display text-[1.05rem] text-forest-900 hover:underline">
                    {item.product_name_snapshot}
                  </Link>
                ) : (
                  <p className="font-display text-[1.05rem] text-forest-900">{item.product_name_snapshot}</p>
                )}
                <p className="text-sm text-ink-500">
                  {item.weight_snapshot} · {item.quantity} × {formatPKR(item.unit_price)}
                </p>
              </div>
              <p className="font-medium tabular-nums">{formatPKR(item.subtotal)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-5 ml-auto max-w-xs space-y-2.5 text-sm">
          <div className="flex justify-between"><dt className="text-ink-500">Subtotal</dt><dd className="tabular-nums">{formatPKR(order.subtotal)}</dd></div>
          {Number(order.discount_amount) > 0 && (
            <div className="flex justify-between text-forest-700">
              <dt>Discount {order.coupon_code && `(${order.coupon_code})`}</dt>
              <dd className="tabular-nums">−{formatPKR(order.discount_amount)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-ink-500">Delivery</dt>
            <dd className="tabular-nums">{Number(order.shipping_fee) === 0 ? 'Free' : formatPKR(order.shipping_fee)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-3 text-base font-semibold text-forest-900">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatPKR(order.total_amount)}</dd>
          </div>
        </dl>
      </section>

      <aside className="space-y-6 text-sm">
        <div className="rounded-xs border border-line bg-white p-5">
          <h3 className="font-sans text-xs font-semibold tracking-[0.14em] text-ink-500 uppercase">Delivery to</h3>
          <p className="mt-3 font-medium text-forest-900">{order.shipping_full_name}</p>
          <p className="mt-1 text-ink-700">{order.shipping_address}</p>
          <p className="text-ink-700">
            {order.shipping_city}
            {order.shipping_postal_code && ` ${order.shipping_postal_code}`}
          </p>
          <p className="mt-2 text-ink-500">{formatPhone(order.shipping_phone)} · {order.shipping_email}</p>
          {order.notes && <p className="mt-3 border-t border-line pt-3 text-ink-700">Note: {order.notes}</p>}
        </div>
        <div className="rounded-xs border border-line bg-white p-5">
          <h3 className="font-sans text-xs font-semibold tracking-[0.14em] text-ink-500 uppercase">Payment</h3>
          <p className="mt-3 font-medium text-forest-900">{PAYMENT_METHOD_LABEL[order.payment_method]}</p>
          <p className="text-ink-500">{PAYMENT_STATUS_LABEL[order.payment_status]}</p>
          <p className="mt-3 text-xs text-ink-400">Placed {formatDate(order.created_at, true)}</p>
        </div>
      </aside>
    </div>
  )
}
