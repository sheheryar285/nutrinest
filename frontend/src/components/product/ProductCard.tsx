import clsx from 'clsx'
import { useState } from 'react'
import { Link } from 'react-router'

import { defaultVariant, VariantSelector } from '@/components/product/VariantSelector'
import { Button } from '@/components/ui/Button'
import { Badge, Price, Skeleton, StarRating } from '@/components/ui/primitives'
import { useCart } from '@/context/CartContext'
import { discountPercent } from '@/lib/format'
import type { ProductSummary } from '@/types/api'

export function ProductCard({ product, priority = false }: { product: ProductSummary; priority?: boolean }) {
  const { addItem } = useCart()
  const [selected, setSelected] = useState(() => defaultVariant(product.variants))
  const [adding, setAdding] = useState(false)
  const soldOut = product.variants.every((v) => v.stock_quantity === 0)
  const off = selected ? discountPercent(selected.price, selected.compare_at_price) : null
  const href = `/product/${product.slug}`

  const add = async () => {
    if (!selected) return
    setAdding(true)
    await addItem(selected.id, 1, `${product.name} (${selected.weight_label})`)
    setAdding(false)
  }

  return (
    <article className="group flex flex-col" data-testid="product-card">
      <Link to={href} className="relative block aspect-[4/5] overflow-hidden rounded-xs bg-cream-100">
        {product.image_url && (
          <img
            src={product.image_url}
            alt={product.name}
            loading={priority ? 'eager' : 'lazy'}
            className={clsx(
              'size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]',
              soldOut && 'opacity-60 grayscale-[40%]',
            )}
          />
        )}
        <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5">
          {soldOut ? (
            <Badge tone="muted">Sold out</Badge>
          ) : (
            <>
              {off !== null && <Badge tone="gold">Save {off}%</Badge>}
              {product.is_bestseller && <Badge tone="forest">Bestseller</Badge>}
            </>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col pt-4">
        <p className="text-[0.7rem] font-semibold tracking-[0.14em] text-ink-400 uppercase">
          {product.category.name}
        </p>
        <h3 className="mt-1 font-display text-[1.15rem] leading-snug">
          <Link to={href} className="hover:text-forest-700">
            {product.name}
          </Link>
        </h3>
        <div className="mt-1.5 min-h-5">
          {product.rating_average !== null && (
            <StarRating value={product.rating_average} count={product.rating_count} />
          )}
        </div>
        <div className="mt-3">
          {selected && <Price price={selected.price} compareAt={selected.compare_at_price} />}
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5 pt-4">
          <VariantSelector
            size="sm"
            variants={product.variants}
            selectedId={selected?.id}
            onSelect={setSelected}
          />
          <Button
            size="sm"
            variant={soldOut ? 'secondary' : 'primary'}
            onClick={add}
            loading={adding}
            disabled={soldOut || !selected || selected.stock_quantity === 0}
            aria-label={`Add ${product.name} ${selected?.weight_label ?? ''} to cart`}
          >
            {soldOut ? 'Sold out' : 'Add'}
          </Button>
        </div>
      </div>
    </article>
  )
}

export function ProductCardSkeleton() {
  return (
    <div>
      <Skeleton className="aspect-[4/5] w-full" />
      <Skeleton className="mt-4 h-3 w-16" />
      <Skeleton className="mt-2 h-5 w-3/4" />
      <Skeleton className="mt-3 h-4 w-20" />
      <Skeleton className="mt-4 h-8 w-full" />
    </div>
  )
}

export function ProductGrid({
  products,
  loading,
  skeletons = 8,
  columns = 'lg:grid-cols-4',
}: {
  products?: ProductSummary[]
  loading?: boolean
  skeletons?: number
  columns?: string
}) {
  return (
    <div className={clsx('grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3', columns)}>
      {loading
        ? Array.from({ length: skeletons }, (_, i) => <ProductCardSkeleton key={i} />)
        : products?.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} />)}
    </div>
  )
}
