import { useQuery } from '@tanstack/react-query'
import { ArrowRight, BadgeCheck, Leaf, PackageCheck, Truck } from 'lucide-react'
import { Link } from 'react-router'

import { NewsletterForm } from '@/components/home/NewsletterForm'
import { ProductGrid } from '@/components/product/ProductCard'
import { ButtonLink } from '@/components/ui/Button'
import { Skeleton, StarRating, SectionHeading } from '@/components/ui/primitives'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { fetchCategories, fetchProducts, fetchReviewHighlights } from '@/services/catalog'

function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-forest-950">
      <img
        src="/images/site/hero.webp"
        alt="Bowls of almonds, cashews, walnuts and pistachios on a dark table"
        className="absolute inset-0 -z-10 size-full object-cover object-[70%_center] opacity-90"
        fetchPriority="high"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-forest-950 via-forest-950/80 to-forest-950/10" />
      <div className="container-page flex min-h-[560px] items-center py-20 lg:min-h-[640px]">
        <div className="max-w-xl animate-rise">
          <p className="eyebrow !text-gold-400">Hand-sorted · Freshly packed in Lahore</p>
          <h1 className="mt-5 text-[2.7rem] leading-[1.05] font-normal text-ivory sm:text-6xl">
            The finest dry fruits, from the orchard to <em className="text-gold-400">your table.</em>
          </h1>
          <p className="mt-6 max-w-md text-[1.05rem] leading-relaxed text-forest-100/90">
            Mamra almonds, Hunza apricots, Khairpur dates and hand-packed gift boxes, delivered
            fresh to every city in Pakistan.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <ButtonLink to="/shop" variant="gold" size="lg">
              Shop the collection
            </ButtonLink>
            <ButtonLink
              to="/shop/gift-boxes"
              size="lg"
              variant="outline"
              className="border-ivory/50 text-ivory hover:border-ivory hover:bg-ivory hover:text-forest-900"
            >
              Explore gift boxes
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  )
}

function TrustStrip() {
  const items = [
    { icon: Truck, title: 'Free delivery', text: 'On orders over Rs 5,000' },
    { icon: PackageCheck, title: 'Cash on Delivery', text: 'Pay when it arrives' },
    { icon: Leaf, title: 'Packed weekly', text: 'Small batches, never stale' },
    { icon: BadgeCheck, title: 'Freshness promise', text: 'Not happy? We make it right' },
  ]
  return (
    <section className="border-b border-line bg-cream-100">
      <div className="container-page grid grid-cols-2 gap-6 py-7 lg:grid-cols-4">
        {items.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex items-center gap-3.5">
            <Icon className="size-6 shrink-0 text-gold-600" strokeWidth={1.5} aria-hidden />
            <div>
              <p className="text-sm font-semibold text-forest-900">{title}</p>
              <p className="text-xs text-ink-500">{text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function CategoryShowcase() {
  const { data: categories, isLoading } = useQuery({
    queryKey: ['catalog', 'categories'],
    queryFn: fetchCategories,
  })
  return (
    <section className="container-page py-20 sm:py-24">
      <SectionHeading
        eyebrow="Shop by category"
        title="Something for every season"
        action={
          <Link to="/shop" className="group flex items-center gap-1.5 text-sm font-medium text-forest-800">
            View all products <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        }
      />
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
        {isLoading
          ? Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="aspect-square" />)
          : categories?.map((c) => (
              <Link key={c.id} to={`/shop/${c.slug}`} className="group">
                <div className="aspect-square overflow-hidden rounded-xs bg-cream-100">
                  {c.image_url && (
                    <img
                      src={c.image_url}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  )}
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg group-hover:text-forest-700">{c.name}</h3>
                  <span className="text-xs text-ink-400 italic">{c.local_name}</span>
                </div>
              </Link>
            ))}
      </div>
    </section>
  )
}

function BestSellers() {
  const { data, isLoading } = useQuery({
    queryKey: ['catalog', 'products', 'popular-home'],
    queryFn: () => fetchProducts({ sort: 'popular', page_size: 8, in_stock: true }),
  })
  return (
    <section className="container-page py-4 sm:py-8">
      <SectionHeading
        eyebrow="Best sellers"
        title="Our customers' favourites"
        action={
          <Link to="/shop?sort=popular" className="group flex items-center gap-1.5 text-sm font-medium text-forest-800">
            Shop best sellers <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        }
      >
        Ranked by what customers actually order.
      </SectionHeading>
      <ProductGrid products={data?.items} loading={isLoading} />
    </section>
  )
}

function Collections() {
  const collections = [
    {
      title: 'The Gifting Edit',
      text: 'Wooden boxes and serving platters for Eid, weddings and thank-yous.',
      to: '/shop/gift-boxes',
      image: '/images/products/heritage-gift-box-1.webp',
    },
    {
      title: "From Pakistan's Valleys",
      text: 'Hunza apricots, Swat walnuts and Khairpur Aseel dates.',
      to: '/shop?q=Pakistan',
      image: '/images/products/hunza-apricots-1.webp',
    },
    {
      title: 'Winter Mewa',
      text: 'Balanced mixes for warmth and energy through cold months.',
      to: '/shop/mixed-dry-fruits',
      image: '/images/products/royal-mix-1.webp',
    },
  ]
  return (
    <section className="container-page py-20 sm:py-24">
      <SectionHeading eyebrow="Featured collections" title="Curated for the moment" />
      <div className="grid gap-5 md:grid-cols-3">
        {collections.map((c, i) => (
          <Link
            key={c.title}
            to={c.to}
            className={`group relative isolate flex min-h-[380px] flex-col justify-end overflow-hidden rounded-xs p-7 ${i === 0 ? 'md:min-h-[460px]' : ''}`}
          >
            <img
              src={c.image}
              alt=""
              loading="lazy"
              className="absolute inset-0 -z-10 size-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-forest-950/85 via-forest-950/25 to-transparent" />
            <h3 className="text-[1.75rem] leading-tight text-ivory">{c.title}</h3>
            <p className="mt-2 max-w-xs text-sm text-forest-100">{c.text}</p>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-gold-400">
              Explore <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}

function SeasonalOffers() {
  const { data, isLoading } = useQuery({
    queryKey: ['catalog', 'products', 'on-sale-home'],
    queryFn: () => fetchProducts({ on_sale: true, page_size: 4, sort: 'popular' }),
  })
  if (!isLoading && !data?.items.length) return null
  return (
    <section className="bg-cream-100 py-20 sm:py-24">
      <div className="container-page">
        <SectionHeading
          eyebrow="Seasonal offers"
          title="Winter savings"
          action={<ButtonLink to="/offers" variant="outline">See all offers</ButtonLink>}
        >
          Limited-time prices on selected sizes while the new season's stock lasts.
        </SectionHeading>
        <ProductGrid products={data?.items} loading={isLoading} skeletons={4} />
      </div>
    </section>
  )
}

function WhyChooseUs() {
  const points = [
    {
      n: '01',
      title: 'Sourced at origin',
      text: 'We buy directly from growers and trusted importers: apricots from Hunza, walnuts from Swat, Aseel dates from Khairpur.',
    },
    {
      n: '02',
      title: 'Sorted by hand',
      text: 'Every batch is checked for size, colour and freshness. Broken, shrivelled or stale pieces never make it into a pack.',
    },
    {
      n: '03',
      title: 'Packed fresh, weekly',
      text: 'We pack in small batches in resealable, food-grade pouches, so what arrives tastes like the new season.',
    },
    {
      n: '04',
      title: 'Honest pricing',
      text: 'Clear prices per pack size, free delivery over Rs 5,000 and Cash on Delivery everywhere. No surprises at the door.',
    },
  ]
  return (
    <section className="container-page grid gap-14 py-20 sm:py-28 lg:grid-cols-2 lg:items-center">
      <div className="relative">
        <img
          src="/images/site/market.webp"
          alt="A colourful display of dried fruits and nuts"
          loading="lazy"
          className="aspect-[4/5] w-full rounded-xs object-cover sm:aspect-[5/4] lg:aspect-[4/5]"
        />
        <div className="absolute -right-3 -bottom-6 hidden max-w-[15rem] rounded-xs bg-forest-800 p-6 text-ivory shadow-pop sm:block">
          <p className="font-display text-4xl text-gold-400">25+</p>
          <p className="mt-1 text-sm text-forest-100">premium varieties, hand-picked for quality</p>
        </div>
      </div>
      <div>
        <p className="eyebrow">Why NutriNest</p>
        <h2 className="mt-3 text-4xl leading-tight sm:text-5xl">Quality you can taste in every handful.</h2>
        <div className="mt-10 grid gap-8 sm:grid-cols-2">
          {points.map((p) => (
            <div key={p.n} className="border-t border-line pt-5">
              <p className="font-display text-sm text-gold-600">{p.n}</p>
              <h3 className="mt-2 text-xl">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-500">{p.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Testimonials() {
  const { data } = useQuery({ queryKey: ['catalog', 'review-highlights'], queryFn: fetchReviewHighlights })
  if (!data?.length) return null
  return (
    <section className="bg-forest-900 py-20 text-ivory sm:py-24">
      <div className="container-page">
        <div className="mb-12 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow !text-gold-400">Customer reviews</p>
            <h2 className="mt-3 text-4xl text-ivory sm:text-5xl">Loved across Pakistan</h2>
          </div>
          <p className="text-xs text-forest-200">
            Demonstration content: these are sample reviews created for this demo store.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {data.map((r) => (
            <figure key={r.id} className="flex flex-col rounded-xs border border-white/10 bg-white/[0.03] p-7">
              <StarRating value={r.rating} />
              {r.title && <p className="mt-4 font-display text-xl text-ivory">“{r.title}”</p>}
              <blockquote className="mt-3 flex-1 text-[0.95rem] leading-relaxed text-forest-100">{r.body}</blockquote>
              <figcaption className="mt-6 flex items-end justify-between gap-3 border-t border-white/10 pt-4 text-sm">
                <span>
                  <span className="font-medium text-ivory">{r.author_name}</span>
                  {r.city && <span className="text-forest-200">, {r.city}</span>}
                </span>
                <Link to={`/product/${r.product_slug}`} className="text-right text-xs text-gold-400 hover:underline">
                  {r.product_name}
                </Link>
              </figcaption>
              {r.is_sample && <span className="mt-3 text-[0.68rem] tracking-wide text-forest-200/70 uppercase">Sample review</span>}
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}

function NewsletterBlock() {
  return (
    <section className="container-page pt-20 sm:pt-28">
      <div className="grid items-center gap-10 overflow-hidden rounded-xs bg-cream-100 md:grid-cols-2">
        <img src="/images/site/bowl.webp" alt="" loading="lazy" className="h-64 w-full object-cover md:h-full md:max-h-[380px]" />
        <div className="px-7 pb-10 md:py-12 md:pr-12 md:pl-0">
          <p className="eyebrow">The NutriNest letter</p>
          <h2 className="mt-3 text-3xl leading-tight sm:text-4xl">New harvests, recipes &amp; early offers</h2>
          <p className="mt-3 mb-6 text-ink-500">One thoughtful email a month. Unsubscribe anytime.</p>
          <NewsletterForm />
        </div>
      </div>
    </section>
  )
}

export function HomePage() {
  useDocumentTitle('Premium Dry Fruits, Delivered Across Pakistan')
  return (
    <>
      <Hero />
      <TrustStrip />
      <CategoryShowcase />
      <BestSellers />
      <Collections />
      <SeasonalOffers />
      <WhyChooseUs />
      <Testimonials />
      <NewsletterBlock />
    </>
  )
}
