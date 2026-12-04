import clsx from 'clsx'

import type { Variant } from '@/types/api'

/** Package-size picker. Sold-out sizes stay visible but cannot be chosen. */
export function VariantSelector({
  variants,
  selectedId,
  onSelect,
  size = 'md',
}: {
  variants: Variant[]
  selectedId: number | undefined
  onSelect: (variant: Variant) => void
  size?: 'sm' | 'md'
}) {
  return (
    <div role="radiogroup" aria-label="Package size" className="flex flex-wrap gap-2">
      {variants.map((variant) => {
        const selected = variant.id === selectedId
        const soldOut = variant.stock_quantity === 0
        return (
          <button
            key={variant.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={soldOut}
            onClick={() => onSelect(variant)}
            className={clsx(
              'rounded-sm border font-medium tabular-nums transition-colors',
              size === 'sm' ? 'h-8 min-w-12 px-2.5 text-xs' : 'h-11 min-w-20 px-4 text-sm',
              selected
                ? 'border-forest-800 bg-forest-800 text-ivory'
                : 'border-line bg-white text-ink-700 hover:border-forest-700',
              soldOut && 'cursor-not-allowed border-dashed text-ink-400 line-through opacity-60 hover:border-line',
            )}
          >
            {variant.weight_label}
          </button>
        )
      })}
    </div>
  )
}

/** The variant to preselect: the first one in stock, else the first one. */
export function defaultVariant(variants: Variant[]): Variant | undefined {
  return variants.find((v) => v.stock_quantity > 0) ?? variants[0]
}
