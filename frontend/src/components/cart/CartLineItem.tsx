import clsx from 'clsx'
import { AlertCircle, Trash2 } from 'lucide-react'
import { Link } from 'react-router'

import { QuantityStepper } from '@/components/ui/primitives'
import { useCart } from '@/context/CartContext'
import { formatPKR } from '@/lib/format'
import type { CartLine } from '@/types/api'

const MAX_PER_ITEM = 20

export function CartLineItem({ line, compact = false }: { line: CartLine; compact?: boolean }) {
  const { updateLine, removeLine, isUpdating } = useCart()
  const maxQty = Math.max(1, Math.min(MAX_PER_ITEM, line.stock_quantity))

  return (
    <div className={clsx('flex gap-4', compact ? 'py-4' : 'py-6')} data-testid="cart-line">
      <Link
        to={`/product/${line.product_slug}`}
        className={clsx('shrink-0 overflow-hidden rounded-xs bg-cream-100', compact ? 'size-20' : 'size-24 sm:size-28')}
      >
        {line.image_url && (
          <img src={line.image_url} alt={line.product_name} className="size-full object-cover" loading="lazy" />
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              to={`/product/${line.product_slug}`}
              className="block font-display text-[1.05rem] leading-snug text-forest-900 hover:underline"
            >
              {line.product_name}
            </Link>
            <p className="mt-0.5 text-sm text-ink-500 tabular-nums">{formatPKR(line.unit_price)} each</p>
          </div>
          <p className="font-semibold text-forest-900 tabular-nums">{formatPKR(line.line_total)}</p>
        </div>

        {line.issue && (
          <p className="mt-2 flex items-center gap-1.5 text-sm text-danger-600" role="alert">
            <AlertCircle className="size-4" aria-hidden /> {line.issue}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-3 pt-3">
          {line.available_variants.length > 1 ? (
            <select
              aria-label={`Package size for ${line.product_name}`}
              value={line.variant_id}
              disabled={isUpdating}
              onChange={(e) => updateLine(line, { variant_id: Number(e.target.value) })}
              className="h-9 rounded-sm border border-line bg-white px-2.5 text-sm focus:border-forest-700 focus:outline-none"
            >
              {line.available_variants.map((v) => (
                <option key={v.id} value={v.id} disabled={v.stock_quantity === 0}>
                  {v.weight_label} · {formatPKR(v.price)}
                  {v.stock_quantity === 0 ? ' (sold out)' : ''}
                </option>
              ))}
            </select>
          ) : (
            <span className="rounded-sm border border-line px-2.5 py-1.5 text-sm text-ink-700">{line.weight_label}</span>
          )}
          <QuantityStepper
            size="sm"
            value={line.quantity}
            max={maxQty}
            disabled={isUpdating}
            onChange={(quantity) => updateLine(line, { quantity })}
            label={`Quantity of ${line.product_name}`}
          />
          <button
            type="button"
            onClick={() => removeLine(line)}
            disabled={isUpdating}
            className="ml-auto flex items-center gap-1 text-sm text-ink-500 hover:text-danger-600"
            aria-label={`Remove ${line.product_name} from cart`}
          >
            <Trash2 className="size-4" aria-hidden />
            {!compact && 'Remove'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function FreeShippingMeter({ subtotal, threshold, remaining }: { subtotal: string; threshold: string; remaining: string }) {
  const progress = Math.min(100, (Number(subtotal) / Number(threshold)) * 100)
  const unlocked = Number(remaining) <= 0 && Number(subtotal) > 0
  return (
    <div>
      <p className="text-sm text-ink-700">
        {unlocked ? (
          <span className="font-medium text-forest-700">You've unlocked free delivery.</span>
        ) : (
          <>
            Add <span className="font-semibold tabular-nums">{formatPKR(remaining)}</span> more for free delivery
          </>
        )}
      </p>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-cream-200" aria-hidden>
        <div className="h-full bg-forest-700 transition-[width] duration-500" style={{ width: `${progress}%` }} />
      </div>
    </div>
  )
}
