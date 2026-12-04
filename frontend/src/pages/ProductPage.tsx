import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { Check, PackageCheck, ShieldCheck, Truck } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router'

import { ProductGrid } from '@/components/product/ProductCard'
import { defaultVariant, VariantSelector } from '@/components/product/VariantSelector'
import { Button } from '@/components/ui/Button'
import {
  Badge,
  EmptyState,
  ErrorNotice,
  Price,
  QuantityStepper,
  Skeleton,
  StarRating,
  TextArea,
  TextField,
} from '@/components/ui/primitives'
import { useAuth } from '@/context/AuthContext'
import { useCart } from '@/context/CartContext'
import { useToast } from '@/context/ToastContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ApiError, errorMessage } from '@/lib/api'
import { formatDate, formatPKR } from '@/lib/format'
import { fetchProduct, fetchRelated, fetchReviews, postReview } from '@/services/catalog'
import type { ProductDetail, Variant } from '@/types/api'

const MAX_PER_ITEM = 20

function Gallery({ product }: { product: ProductDetail }) {
  const images = product.images.length
    ? product.images
    : product.image_url
      ? [{ id: 0, url: product.image_url, alt_text: product.name, sort_order: 0 }]
      : []
  const [active, setActive] = useState(0)
  useEffect(() => setActive(0), [product.id])
  const current = images[active]

  return (
    <div className="flex flex-col-reverse gap-4 sm:flex-row">
      {images.length > 1 && (
        <div className="flex gap-3 sm:flex-col" role="tablist" aria-label="Product images">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={`Show image ${i + 1}`}
              onClick={() => setActive(i)}
              className={clsx(
                'size-18 shrink-0 overflow-hidden rounded-xs border-2 transition-colors sm:size-20',
                i === active ? 'border-forest-800' : 'border-transparent opacity-70 hover:opacity-100',
              )}
            >
              <img src={img.url} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
      <div className="aspect-square flex-1 overflow-hidden rounded-xs bg-cream-100">
        {current && (
          <img key={current.url} src={current.url} alt={current.alt_text ?? product.name} className="size-full animate-fade-in object-cover" />
        )}
      </div>
    </div>
  )
}

function StockNote({ variant }: { variant: Variant }) {
  if (variant.stock_quantity === 0)
    return <p className="text-sm font-medium text-danger-600">Out of stock in this size</p>
  if (variant.stock_quantity <= 10)
    return <p className="text-sm font-medium text-gold-700">Only {variant.stock_quantity} left in stock. Order soon.</p>
  return (
    <p className="flex items-center gap-1.5 text-sm text-forest-700">
      <Check className="size-4" aria-hidden /> In stock, ready to ship
    </p>
  )
}

function Reviews({ product }: { product: ProductDetail }) {
  const { user } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data: reviews = [] } = useQuery({
    queryKey: ['catalog', 'reviews', product.id],
    queryFn: () => fetchReviews(product.id),
  })
  const [rating, setRating] = useState(5)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [fieldError, setFieldError] = useState<string>()

  const mutation = useMutation({
    mutationFn: () => postReview(product.id, { rating, title: title || undefined, body }),
    onSuccess: () => {
      toast.success('Thank you! Your review has been posted.')
      setTitle('')
      setBody('')
      queryClient.invalidateQueries({ queryKey: ['catalog'] })
    },
    onError: (error) => {
      if (error instanceof ApiError && error.fieldErrors.body) setFieldError(error.fieldErrors.body)
      else toast.error(errorMessage(error))
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!body.trim()) return setFieldError('Please write a few words about the product')
    setFieldError(undefined)
    mutation.mutate()
  }

  const alreadyReviewed = user && reviews.some((r) => r.author_name === user.full_name && !r.is_sample)

  return (
    <section aria-labelledby="reviews-heading" className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
      <div>
        <h2 id="reviews-heading" className="text-3xl">Reviews</h2>
        {product.rating_average !== null ? (
          <div className="mt-4 flex items-center gap-4">
            <p className="font-display text-5xl text-forest-900">{product.rating_average.toFixed(1)}</p>
            <div>
              <StarRating value={product.rating_average} size="md" />
              <p className="mt-1 text-sm text-ink-500">Based on {product.rating_count} reviews</p>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-ink-500">No reviews yet.</p>
        )}
        {reviews.some((r) => r.is_sample) && (
          <p className="mt-4 text-xs text-ink-400">Reviews marked “Sample” are demonstration content.</p>
        )}

        <div className="mt-8 rounded-xs border border-line bg-white p-6">
          {!user ? (
            <p className="text-sm text-ink-700">
              <Link to="/login" state={{ from: `/product/${product.slug}` }} className="link-underline font-medium text-forest-800">
                Sign in
              </Link>{' '}
              to write a review.
            </p>
          ) : alreadyReviewed ? (
            <p className="text-sm text-ink-700">Thank you for reviewing this product.</p>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <p className="font-display text-lg">Write a review</p>
              <div role="radiogroup" aria-label="Your rating" className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={rating === n}
                    aria-label={`${n} star${n > 1 ? 's' : ''}`}
                    onClick={() => setRating(n)}
                    className={clsx('text-2xl leading-none', n <= rating ? 'text-gold-500' : 'text-cream-300')}
                  >
                    ★
                  </button>
                ))}
              </div>
              <TextField label="Title" optional value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
              <TextArea label="Your review" value={body} maxLength={2000} error={fieldError} onChange={(e) => setBody(e.target.value)} />
              <Button type="submit" loading={mutation.isPending}>
                Post review
              </Button>
            </form>
          )}
        </div>
      </div>

      <div className="divide-y divide-line">
        {reviews.length === 0 && <p className="text-ink-500">Be the first to share your thoughts.</p>}
        {reviews.map((r) => (
          <article key={r.id} className="py-6 first:pt-0">
            <div className="flex flex-wrap items-center gap-2">
              <StarRating value={r.rating} />
              {r.is_verified_purchase && <Badge tone="forest">Verified purchase</Badge>}
              {r.is_sample && <Badge tone="muted">Sample</Badge>}
            </div>
            {r.title && <h3 className="mt-3 font-display text-lg">{r.title}</h3>}
            <p className="mt-2 leading-relaxed text-ink-700">{r.body}</p>
            <p className="mt-3 text-xs text-ink-500">
              {r.author_name}
              {r.city && `, ${r.city}`} · {formatDate(r.created_at)}
            </p>
          </article>
        ))}
      </div>
    </section>
  )
}

export function ProductPage() {
  const { slug = '' } = useParams()
  const { addItem } = useCart()
  const { data: product, isLoading, isError, error } = useQuery({
    queryKey: ['catalog', 'product', slug],
    queryFn: () => fetchProduct(slug),
    retry: (count, err) => !(err instanceof ApiError && err.status === 404) && count < 2,
  })
  const { data: related } = useQuery({
    queryKey: ['catalog', 'related', product?.id],
    queryFn: () => fetchRelated(product!.id),
    enabled: Boolean(product),
  })
  const [variant, setVariant] = useState<Variant>()
  const [quantity, setQuantity] = useState(1)
  const [adding, setAdding] = useState(false)
  useDocumentTitle(product?.name)

  useEffect(() => {
    if (product) {
      setVariant(defaultVariant(product.variants))
      setQuantity(1)
    }
  }, [product])

  // Keep the chosen quantity within the stock of the chosen size.
  useEffect(() => {
    if (variant) setQuantity((q) => Math.max(1, Math.min(q, variant.stock_quantity || 1)))
  }, [variant])

  if (isLoading) {
    return (
      <div className="container-page grid gap-12 py-14 lg:grid-cols-2">
        <Skeleton className="aspect-square" />
        <div className="space-y-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    )
  }

  if (isError || !product) {
    const notFound = error instanceof ApiError && error.status === 404
    return (
      <div className="container-page py-16">
        {notFound ? (
          <EmptyState title="We couldn't find that product" action={<Link to="/shop" className="link-underline text-forest-800">Browse all products</Link>}>
            It may have been renamed or is no longer available.
          </EmptyState>
        ) : (
          <ErrorNotice message={errorMessage(error)} />
        )}
      </div>
    )
  }

  const maxQty = variant ? Math.max(1, Math.min(MAX_PER_ITEM, variant.stock_quantity)) : 1
  const soldOut = !variant || variant.stock_quantity === 0

  const add = async () => {
    if (!variant) return
    setAdding(true)
    await addItem(variant.id, quantity, `${product.name} (${variant.weight_label})`)
    setAdding(false)
  }

  const specs = [
    ['Origin', product.origin],
    ['Ingredients', product.ingredients],
    ['Package sizes', product.variants.map((v) => v.weight_label).join(', ')],
    ['Shelf life', product.shelf_life],
    ['Storage', product.storage],
    ['SKU', variant?.sku],
  ].filter(([, value]) => value) as [string, string][]

  return (
    <div className="container-page pt-8 pb-8 sm:pt-12">
      <nav aria-label="Breadcrumb" className="mb-8 text-sm text-ink-500">
        <Link to="/" className="hover:text-forest-800">Home</Link>
        <span className="mx-2">/</span>
        <Link to={`/shop/${product.category.slug}`} className="hover:text-forest-800">{product.category.name}</Link>
        <span className="mx-2">/</span>
        <span className="text-ink-700">{product.name}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <Gallery product={product} />

        <div className="lg:pt-2">
          <div className="flex flex-wrap gap-2">
            {product.is_bestseller && <Badge tone="forest">Bestseller</Badge>}
            {!product.is_active && <Badge tone="danger">Inactive (admin preview)</Badge>}
          </div>
          <p className="eyebrow mt-4">{product.category.name}</p>
          <h1 className="mt-2 text-4xl leading-[1.1] sm:text-5xl">{product.name}</h1>
          {product.rating_average !== null && (
            <a href="#reviews" className="mt-3 inline-block">
              <StarRating value={product.rating_average} count={product.rating_count} size="md" />
            </a>
          )}
          <p className="mt-5 text-[1.05rem] leading-relaxed text-ink-700">{product.short_description}</p>

          <div className="mt-7 border-t border-line pt-7">
            {variant && (
              <div data-testid="product-price">
                <Price price={variant.price} compareAt={variant.compare_at_price} size="lg" />
              </div>
            )}
            {variant && (
              <p className="mt-1 text-xs text-ink-500">
                {formatPKR((Number(variant.price) / variant.weight_grams) * 1000)} per kg · Prices include all taxes
              </p>
            )}

            <div className="mt-6">
              <p className="mb-2.5 text-sm font-medium text-ink-700">
                Package size: <span className="text-forest-900">{variant?.weight_label}</span>
              </p>
              <VariantSelector variants={product.variants} selectedId={variant?.id} onSelect={setVariant} />
            </div>

            <div className="mt-6">{variant && <StockNote variant={variant} />}</div>

            <div className="mt-5 flex flex-wrap gap-3">
              <QuantityStepper value={quantity} onChange={setQuantity} max={maxQty} disabled={soldOut} />
              <Button size="md" className="min-w-52 flex-1" onClick={add} loading={adding} disabled={soldOut} data-testid="add-to-cart">
                {soldOut ? 'Out of stock' : `Add to cart · ${formatPKR(Number(variant.price) * quantity)}`}
              </Button>
            </div>
          </div>

          <ul className="mt-8 space-y-3 border-t border-line pt-7 text-sm text-ink-700">
            <li className="flex items-center gap-3">
              <Truck className="size-5 text-gold-600" strokeWidth={1.5} aria-hidden /> Free delivery on orders over Rs 5,000 · 2–5 working days
            </li>
            <li className="flex items-center gap-3">
              <PackageCheck className="size-5 text-gold-600" strokeWidth={1.5} aria-hidden /> Cash on Delivery available nationwide
            </li>
            <li className="flex items-center gap-3">
              <ShieldCheck className="size-5 text-gold-600" strokeWidth={1.5} aria-hidden /> Freshness promise: not satisfied? We'll make it right
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-20 grid gap-12 border-t border-line pt-14 lg:grid-cols-[1.5fr_1fr]">
        <section>
          <h2 className="text-3xl">About this product</h2>
          <p className="mt-5 max-w-2xl text-[1.02rem] leading-relaxed whitespace-pre-line text-ink-700">{product.description}</p>
        </section>
        <section aria-labelledby="spec-heading">
          <h2 id="spec-heading" className="text-3xl">Specifications</h2>
          <dl className="mt-5 divide-y divide-line border-y border-line">
            {specs.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[8rem_1fr] gap-4 py-3.5 text-sm">
                <dt className="text-ink-500">{label}</dt>
                <dd className="text-ink-900">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <div id="reviews" className="mt-20 scroll-mt-32 border-t border-line pt-14">
        <Reviews product={product} />
      </div>

      {related && related.length > 0 && (
        <section className="mt-20 border-t border-line pt-14">
          <h2 className="mb-10 text-3xl">You may also like</h2>
          <ProductGrid products={related} />
        </section>
      )}
    </div>
  )
}
