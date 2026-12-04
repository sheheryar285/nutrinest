import { keepPreviousData, useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { ChevronLeft, ChevronRight, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'

import { ProductGrid } from '@/components/product/ProductCard'
import { Button } from '@/components/ui/Button'
import { Drawer } from '@/components/ui/Drawer'
import { Checkbox, EmptyState, ErrorNotice } from '@/components/ui/primitives'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { errorMessage } from '@/lib/api'
import { fetchCategories, fetchProducts } from '@/services/catalog'
import type { ProductQuery, ProductSort } from '@/services/catalog'

const SORTS: { value: ProductSort; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'popular', label: 'Best selling' },
  { value: 'rating', label: 'Top rated' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'newest', label: 'Newest' },
  { value: 'name', label: 'Name A–Z' },
]

const PRICE_PRESETS = [
  { label: 'Under Rs 1,000', min: undefined, max: 1000 },
  { label: 'Rs 1,000 – 2,000', min: 1000, max: 2000 },
  { label: 'Rs 2,000 – 5,000', min: 2000, max: 5000 },
  { label: 'Over Rs 5,000', min: 5000, max: undefined },
]

const PAGE_SIZE = 12

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="border-b border-line py-6 first:pt-0">
      <legend className="mb-4 font-display text-lg text-forest-900">{title}</legend>
      {children}
    </fieldset>
  )
}

function Filters({ category }: { category?: string }) {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { data: categories = [] } = useQuery({ queryKey: ['catalog', 'categories'], queryFn: fetchCategories })
  const [min, setMin] = useState(params.get('min_price') ?? '')
  const [max, setMax] = useState(params.get('max_price') ?? '')

  useEffect(() => {
    setMin(params.get('min_price') ?? '')
    setMax(params.get('max_price') ?? '')
  }, [params])

  const update = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined || value === '') next.delete(key)
      else next.set(key, value)
    }
    next.delete('page')
    setParams(next)
  }

  const applyPrice = (e: FormEvent) => {
    e.preventDefault()
    update({ min_price: min, max_price: max })
  }

  const query = params.toString()
  return (
    <div>
      <FilterGroup title="Category">
        <ul className="space-y-1">
          <li>
            <Link
              to={`/shop${query ? `?${query}` : ''}`}
              className={clsx('flex justify-between rounded-xs px-2 py-1.5 text-sm', !category ? 'bg-forest-50 font-semibold text-forest-900' : 'text-ink-700 hover:bg-cream-100')}
            >
              All products
            </Link>
          </li>
          {categories.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => navigate(`/shop/${c.slug}${query ? `?${query}` : ''}`)}
                className={clsx(
                  'flex w-full justify-between rounded-xs px-2 py-1.5 text-left text-sm',
                  category === c.slug ? 'bg-forest-50 font-semibold text-forest-900' : 'text-ink-700 hover:bg-cream-100',
                )}
                aria-current={category === c.slug ? 'page' : undefined}
              >
                <span>{c.name}</span>
                <span className="text-xs text-ink-400 tabular-nums">{c.product_count}</span>
              </button>
            </li>
          ))}
        </ul>
      </FilterGroup>

      <FilterGroup title="Price">
        <div className="space-y-1.5">
          {PRICE_PRESETS.map((p) => {
            const active =
              (params.get('min_price') ?? '') === (p.min?.toString() ?? '') &&
              (params.get('max_price') ?? '') === (p.max?.toString() ?? '')
            return (
              <button
                key={p.label}
                type="button"
                onClick={() =>
                  active
                    ? update({ min_price: undefined, max_price: undefined })
                    : update({ min_price: p.min?.toString(), max_price: p.max?.toString() })
                }
                className={clsx(
                  'block w-full rounded-xs px-2 py-1.5 text-left text-sm',
                  active ? 'bg-forest-50 font-semibold text-forest-900' : 'text-ink-700 hover:bg-cream-100',
                )}
              >
                {p.label}
              </button>
            )
          })}
        </div>
        <form onSubmit={applyPrice} className="mt-4 flex items-end gap-2">
          <label className="flex-1 text-xs text-ink-500">
            Min (Rs)
            <input
              inputMode="numeric"
              value={min}
              onChange={(e) => setMin(e.target.value.replace(/\D/g, ''))}
              className="field-input mt-1 !py-2 text-sm"
              aria-label="Minimum price"
            />
          </label>
          <label className="flex-1 text-xs text-ink-500">
            Max (Rs)
            <input
              inputMode="numeric"
              value={max}
              onChange={(e) => setMax(e.target.value.replace(/\D/g, ''))}
              className="field-input mt-1 !py-2 text-sm"
              aria-label="Maximum price"
            />
          </label>
          <Button type="submit" size="sm" variant="secondary" className="!h-[38px]">
            Go
          </Button>
        </form>
      </FilterGroup>

      <FilterGroup title="Availability">
        <div className="space-y-3">
          <Checkbox
            label="In stock only"
            checked={params.get('in_stock') === 'true'}
            onChange={(e) => update({ in_stock: e.target.checked ? 'true' : undefined })}
          />
          <Checkbox
            label="On offer"
            checked={params.get('on_sale') === 'true'}
            onChange={(e) => update({ on_sale: e.target.checked ? 'true' : undefined })}
          />
          <Checkbox
            label="Best sellers"
            checked={params.get('bestseller') === 'true'}
            onChange={(e) => update({ bestseller: e.target.checked ? 'true' : undefined })}
          />
        </div>
      </FilterGroup>
    </div>
  )
}

function Pagination({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null
  return (
    <nav aria-label="Pagination" className="mt-16 flex items-center justify-center gap-1.5">
      <button
        type="button"
        onClick={() => onPage(page - 1)}
        disabled={page <= 1}
        className="grid size-10 place-items-center rounded-sm text-ink-700 hover:bg-cream-100 disabled:opacity-30"
        aria-label="Previous page"
      >
        <ChevronLeft className="size-4" />
      </button>
      {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onPage(n)}
          aria-current={n === page ? 'page' : undefined}
          className={clsx(
            'size-10 rounded-sm text-sm tabular-nums',
            n === page ? 'bg-forest-800 font-semibold text-ivory' : 'text-ink-700 hover:bg-cream-100',
          )}
        >
          {n}
        </button>
      ))}
      <button
        type="button"
        onClick={() => onPage(page + 1)}
        disabled={page >= pages}
        className="grid size-10 place-items-center rounded-sm text-ink-700 hover:bg-cream-100 disabled:opacity-30"
        aria-label="Next page"
      >
        <ChevronRight className="size-4" />
      </button>
    </nav>
  )
}

export function ShopPage({ offers = false }: { offers?: boolean }) {
  const { category } = useParams()
  const [params, setParams] = useSearchParams()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const { data: categories = [] } = useQuery({ queryKey: ['catalog', 'categories'], queryFn: fetchCategories })
  const currentCategory = categories.find((c) => c.slug === category)

  const num = (key: string) => (params.get(key) ? Number(params.get(key)) : undefined)
  const bool = (key: string) => (params.get(key) === 'true' ? true : undefined)
  const page = num('page') ?? 1
  const query: ProductQuery = {
    q: params.get('q') ?? undefined,
    category,
    min_price: num('min_price'),
    max_price: num('max_price'),
    in_stock: bool('in_stock'),
    on_sale: offers ? true : bool('on_sale'),
    bestseller: bool('bestseller'),
    sort: (params.get('sort') as ProductSort) ?? (offers ? 'popular' : 'featured'),
    page,
    page_size: PAGE_SIZE,
  }

  const { data, isLoading, isError, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ['catalog', 'products', query],
    queryFn: () => fetchProducts(query),
    placeholderData: keepPreviousData,
  })

  const title = offers
    ? 'Seasonal offers'
    : query.q
      ? `Results for “${query.q}”`
      : (currentCategory?.name ?? 'All dry fruits & nuts')
  useDocumentTitle(title)

  const setParam = (key: string, value?: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }

  const goToPage = (n: number) => {
    setParam('page', n > 1 ? String(n) : undefined)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const activeChips: { label: string; clear: () => void }[] = []
  if (query.q) activeChips.push({ label: `“${query.q}”`, clear: () => setParam('q') })
  if (query.min_price !== undefined || query.max_price !== undefined)
    activeChips.push({
      label: `Rs ${query.min_price ?? 0} – ${query.max_price ?? '∞'}`,
      clear: () => {
        const next = new URLSearchParams(params)
        next.delete('min_price')
        next.delete('max_price')
        next.delete('page')
        setParams(next)
      },
    })
  if (query.in_stock) activeChips.push({ label: 'In stock', clear: () => setParam('in_stock') })
  if (!offers && query.on_sale) activeChips.push({ label: 'On offer', clear: () => setParam('on_sale') })
  if (query.bestseller) activeChips.push({ label: 'Best sellers', clear: () => setParam('bestseller') })

  return (
    <div className="container-page pt-10 pb-8 sm:pt-14">
      <nav aria-label="Breadcrumb" className="mb-5 text-sm text-ink-500">
        <Link to="/" className="hover:text-forest-800">Home</Link>
        <span className="mx-2">/</span>
        {currentCategory ? (
          <>
            <Link to="/shop" className="hover:text-forest-800">Shop</Link>
            <span className="mx-2">/</span>
            <span className="text-ink-700">{currentCategory.name}</span>
          </>
        ) : (
          <span className="text-ink-700">{offers ? 'Offers' : 'Shop'}</span>
        )}
      </nav>

      <header className="mb-10 max-w-2xl">
        <h1 className="text-4xl leading-tight sm:text-5xl">
          {title}
          {currentCategory?.local_name && !query.q && (
            <span className="ml-3 align-middle text-2xl text-ink-400 italic">{currentCategory.local_name}</span>
          )}
        </h1>
        {(offers || currentCategory?.description) && !query.q && (
          <p className="mt-3 text-ink-500">
            {offers ? 'Limited-time prices on selected sizes, while stocks last.' : currentCategory?.description}
          </p>
        )}
      </header>

      <div className="grid gap-10 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block" aria-label="Filters">
          <Filters category={category} />
        </aside>

        <div>
          <div className="mb-8 flex flex-wrap items-center gap-3 border-b border-line pb-5">
            <Button
              variant="secondary"
              size="sm"
              className="lg:hidden"
              icon={<SlidersHorizontal className="size-4" />}
              onClick={() => setFiltersOpen(true)}
            >
              Filters
            </Button>
            <p className="text-sm text-ink-500" aria-live="polite">
              {data ? `${data.total} ${data.total === 1 ? 'product' : 'products'}` : ' '}
            </p>
            <div className="flex flex-wrap gap-2">
              {activeChips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={chip.clear}
                  className="flex items-center gap-1 rounded-full border border-line bg-white px-3 py-1 text-xs text-ink-700 hover:border-forest-700"
                >
                  {chip.label} <X className="size-3" aria-label="Remove filter" />
                </button>
              ))}
            </div>
            <label className="ml-auto flex items-center gap-2 text-sm text-ink-500">
              Sort by
              <select
                value={query.sort}
                onChange={(e) => setParam('sort', e.target.value)}
                className="h-9 rounded-sm border border-line bg-white px-2.5 text-sm text-ink-900 focus:border-forest-700 focus:outline-none"
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {isError ? (
            <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />
          ) : data && data.items.length === 0 ? (
            <EmptyState title="No products match your filters">
              <p>Try a different search, or clear the filters to see everything.</p>
              <div className="mt-6">
                <Link to={category ? `/shop/${category}` : '/shop'} className="link-underline text-forest-800">
                  Clear all filters
                </Link>
              </div>
            </EmptyState>
          ) : (
            <div className={clsx('transition-opacity', isPlaceholderData && 'opacity-60')}>
              <ProductGrid products={data?.items} loading={isLoading} columns="lg:grid-cols-3 xl:grid-cols-3" skeletons={9} />
            </div>
          )}
          {data && <Pagination page={data.page} pages={data.pages} onPage={goToPage} />}
        </div>
      </div>

      <Drawer open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters" side="left" widthClass="max-w-sm">
        <div className="px-6 py-6">
          <Filters category={category} />
          <Button className="mt-6 w-full" onClick={() => setFiltersOpen(false)}>
            Show {data?.total ?? ''} products
          </Button>
        </div>
      </Drawer>
    </div>
  )
}
