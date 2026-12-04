import { useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { LayoutDashboard, LogOut, Menu, Package, Search, ShoppingBag, User } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router'

import { Logo } from '@/components/layout/Logo'
import { Drawer } from '@/components/ui/Drawer'
import { useAuth } from '@/context/AuthContext'
import { useCart } from '@/context/CartContext'
import { fetchCategories } from '@/services/catalog'

const ANNOUNCEMENTS = [
  'Free delivery across Pakistan on orders over Rs 5,000',
  'Cash on Delivery available nationwide',
  'Winter mewa season: freshly packed every week',
]

function AnnouncementBar() {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % ANNOUNCEMENTS.length), 4500)
    return () => window.clearInterval(timer)
  }, [])
  return (
    <div className="bg-forest-900 text-[0.8rem] text-forest-100">
      <div className="container-page flex h-9 items-center justify-center">
        <p key={index} className="animate-fade-in tracking-wide">
          {ANNOUNCEMENTS[index]}
        </p>
      </div>
    </div>
  )
}

function SearchBox({ className, onDone }: { className?: string; onDone?: () => void }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [value, setValue] = useState(params.get('q') ?? '')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const q = value.trim()
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop')
    onDone?.()
  }

  return (
    <form role="search" onSubmit={submit} className={clsx('relative', className)}>
      <label htmlFor="site-search" className="sr-only">
        Search products
      </label>
      <input
        id="site-search"
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Search almonds, ajwa dates, gift boxes…"
        className="h-11 w-full rounded-sm border border-line bg-white pr-11 pl-4 text-sm placeholder:text-ink-400 focus:border-forest-700 focus:ring-2 focus:ring-forest-700/10 focus:outline-none"
      />
      <button
        type="submit"
        className="absolute inset-y-0 right-0 grid w-11 place-items-center text-ink-500 hover:text-forest-800"
        aria-label="Search"
      >
        <Search className="size-4.5" />
      </button>
    </form>
  )
}

function AccountMenu() {
  const { user, isAdmin, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  useEffect(() => setOpen(false), [location.pathname])

  if (!user) {
    return (
      <Link
        to="/login"
        className="hidden items-center gap-2 rounded-sm px-3 py-2 text-sm font-medium text-ink-700 hover:text-forest-900 sm:flex"
      >
        <User className="size-5" aria-hidden />
        Sign in
      </Link>
    )
  }

  return (
    <div className="relative hidden sm:block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-sm px-3 py-2 text-sm font-medium text-ink-700 hover:text-forest-900"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <User className="size-5" aria-hidden />
        <span className="max-w-28 truncate">{user.full_name.split(' ')[0]}</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden />
          <div
            role="menu"
            className="absolute right-0 z-40 mt-2 w-56 animate-fade-in rounded-sm border border-line bg-white py-2 shadow-card"
          >
            <p className="truncate border-b border-line px-4 pb-2 text-xs text-ink-500">{user.email}</p>
            {isAdmin && (
              <Link role="menuitem" to="/admin" className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-cream-100">
                <LayoutDashboard className="size-4 text-gold-600" /> Admin dashboard
              </Link>
            )}
            <Link role="menuitem" to="/account" className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-cream-100">
              <User className="size-4 text-ink-500" /> My account
            </Link>
            <Link role="menuitem" to="/account/orders" className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-cream-100">
              <Package className="size-4 text-ink-500" /> My orders
            </Link>
            <button
              role="menuitem"
              type="button"
              onClick={logout}
              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm hover:bg-cream-100"
            >
              <LogOut className="size-4 text-ink-500" /> Sign out
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export function Header() {
  const { cart, openDrawer } = useCart()
  const { user, isAdmin, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const { data: categories = [] } = useQuery({
    queryKey: ['catalog', 'categories'],
    queryFn: fetchCategories,
    staleTime: 5 * 60_000,
  })

  useEffect(() => setMenuOpen(false), [location.pathname, location.search])

  const navLink = ({ isActive }: { isActive: boolean }) =>
    clsx(
      'relative py-3 text-[0.86rem] font-medium whitespace-nowrap transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-left after:bg-forest-800 after:transition-transform',
      isActive ? 'text-forest-900 after:scale-x-100' : 'text-ink-700 after:scale-x-0 hover:text-forest-900 hover:after:scale-x-100',
    )

  return (
    <>
      <AnnouncementBar />
      <header className="sticky top-0 z-40 border-b border-line bg-ivory/95 backdrop-blur supports-[backdrop-filter]:bg-ivory/85">
        <div className="container-page flex h-[4.5rem] items-center gap-4 lg:gap-10">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="-ml-2 grid size-10 place-items-center rounded-sm text-ink-700 hover:bg-cream-100 lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="size-5.5" />
          </button>
          <Logo className="shrink-0" />
          <SearchBox className="hidden max-w-xl flex-1 md:block" />
          <div className="ml-auto flex items-center gap-1">
            <AccountMenu />
            <button
              type="button"
              onClick={openDrawer}
              className="relative flex items-center gap-2 rounded-sm px-3 py-2 text-sm font-medium text-ink-700 hover:text-forest-900"
              aria-label={`Open cart, ${cart.item_count} items`}
            >
              <ShoppingBag className="size-5" aria-hidden />
              <span className="hidden sm:inline">Cart</span>
              <span
                className={clsx(
                  'grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[0.7rem] font-semibold tabular-nums',
                  cart.item_count ? 'bg-forest-800 text-ivory' : 'bg-cream-200 text-ink-500',
                )}
                data-testid="cart-count"
              >
                {cart.item_count}
              </span>
            </button>
          </div>
        </div>
        <nav aria-label="Categories" className="hidden border-t border-line/70 lg:block">
          <div className="container-page flex items-center gap-7 overflow-x-auto">
            <NavLink to="/shop" end className={navLink}>
              Shop all
            </NavLink>
            {categories.map((c) => (
              <NavLink key={c.id} to={`/shop/${c.slug}`} className={navLink}>
                {c.name}
              </NavLink>
            ))}
            <NavLink to="/offers" className={({ isActive }) => clsx(navLink({ isActive }), 'text-gold-700')}>
              Offers
            </NavLink>
          </div>
        </nav>
      </header>

      <Drawer open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu" side="left" widthClass="max-w-sm">
        <div className="px-6 py-5">
          <SearchBox onDone={() => setMenuOpen(false)} />
        </div>
        <nav aria-label="Mobile" className="flex flex-col px-3 pb-6">
          {[{ to: '/shop', label: 'Shop all' }, ...categories.map((c) => ({ to: `/shop/${c.slug}`, label: c.name, local: c.local_name })), { to: '/offers', label: 'Offers' }].map(
            (item) => (
              <Link key={item.to} to={item.to} className="flex items-baseline justify-between rounded-sm px-3 py-3 text-[0.95rem] hover:bg-cream-100">
                {item.label}
                {'local' in item && item.local && <span className="text-xs text-ink-400">{item.local}</span>}
              </Link>
            ),
          )}
          <div className="my-4 border-t border-line" />
          {user ? (
            <>
              {isAdmin && (
                <Link to="/admin" className="rounded-sm px-3 py-3 hover:bg-cream-100">
                  Admin dashboard
                </Link>
              )}
              <Link to="/account" className="rounded-sm px-3 py-3 hover:bg-cream-100">
                My account
              </Link>
              <Link to="/account/orders" className="rounded-sm px-3 py-3 hover:bg-cream-100">
                My orders
              </Link>
              <button type="button" onClick={logout} className="rounded-sm px-3 py-3 text-left hover:bg-cream-100">
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="rounded-sm px-3 py-3 hover:bg-cream-100">
                Sign in
              </Link>
              <Link to="/register" className="rounded-sm px-3 py-3 hover:bg-cream-100">
                Create an account
              </Link>
            </>
          )}
        </nav>
      </Drawer>
    </>
  )
}
