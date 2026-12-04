import clsx from 'clsx'
import {
  Boxes,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShoppingCart,
  TicketPercent,
  Users,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'

import { LogoMark } from '@/components/layout/Logo'
import { useAuth } from '@/context/AuthContext'

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingCart },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree },
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/coupons', label: 'Coupons', icon: TicketPercent },
]

function Sidebar() {
  const { user, logout } = useAuth()
  return (
    <div className="flex h-full flex-col bg-forest-900 text-forest-100">
      <Link to="/admin" className="flex items-center gap-2.5 px-6 py-6">
        <LogoMark className="size-7 text-gold-400" />
        <span className="font-display text-xl text-ivory">
          Nutri<em>Nest</em>
        </span>
        <span className="ml-1 rounded-xs bg-white/10 px-1.5 py-0.5 text-[0.62rem] font-semibold tracking-wider text-gold-400 uppercase">
          Admin
        </span>
      </Link>
      <nav aria-label="Admin" className="flex-1 space-y-0.5 px-3">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              clsx(
                'flex items-center gap-3 rounded-sm px-3 py-2.5 text-sm transition-colors',
                isActive ? 'bg-white/10 font-medium text-ivory' : 'text-forest-200 hover:bg-white/5 hover:text-ivory',
              )
            }
          >
            <Icon className="size-4.5" strokeWidth={1.6} aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-1 border-t border-white/10 p-3 text-sm">
        <Link to="/" className="flex items-center gap-3 rounded-sm px-3 py-2.5 text-forest-200 hover:bg-white/5 hover:text-ivory">
          <ExternalLink className="size-4.5" strokeWidth={1.6} aria-hidden /> View store
        </Link>
        <button type="button" onClick={logout} className="flex w-full items-center gap-3 rounded-sm px-3 py-2.5 text-left text-forest-200 hover:bg-white/5 hover:text-ivory">
          <LogOut className="size-4.5" strokeWidth={1.6} aria-hidden /> Sign out
        </button>
        <p className="truncate px-3 pt-2 text-xs text-forest-200/70">{user?.email}</p>
      </div>
    </div>
  )
}

export function AdminLayout() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  useEffect(() => setOpen(false), [location.pathname])

  return (
    <div className="min-h-screen bg-cream-100/60 lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-screen lg:block">
        <Sidebar />
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-forest-950/50" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute inset-y-0 left-0 w-64 animate-fade-in">
            <Sidebar />
          </div>
        </div>
      )}
      <div className="min-w-0">
        <div className="flex items-center gap-3 border-b border-line bg-white px-5 py-3 lg:hidden">
          <button type="button" onClick={() => setOpen(true)} aria-label="Open admin menu" className="grid size-9 place-items-center rounded-sm hover:bg-cream-100">
            <Menu className="size-5" />
          </button>
          <span className="font-display text-lg">Admin</span>
        </div>
        <main className="px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
          <Outlet />
        </main>
      </div>
      <ScrollRestoration />
    </div>
  )
}

export function AdminHeader({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl sm:text-4xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-ink-500">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function Card({ title, children, className, action }: { title?: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={clsx('rounded-sm border border-line bg-white', className)}>
      {title && (
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 className="font-sans text-[0.95rem] font-semibold text-ink-900">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function AdminPager({ page, pages, onPage, total }: { page: number; pages: number; total: number; onPage: (p: number) => void }) {
  return (
    <div className="flex items-center justify-between border-t border-line px-6 py-3 text-sm text-ink-500">
      <span>{total} total</span>
      <div className="flex items-center gap-2">
        <button type="button" className="rounded-sm px-3 py-1.5 hover:bg-cream-100 disabled:opacity-40" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </button>
        <span className="tabular-nums">
          {page} / {pages}
        </span>
        <button type="button" className="rounded-sm px-3 py-1.5 hover:bg-cream-100 disabled:opacity-40" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </button>
      </div>
    </div>
  )
}
