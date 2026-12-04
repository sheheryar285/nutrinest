import { Navigate, Outlet, ScrollRestoration, useLocation } from 'react-router'

import { CartDrawer } from '@/components/cart/CartDrawer'
import { Footer } from '@/components/layout/Footer'
import { Header } from '@/components/layout/Header'
import { Spinner } from '@/components/ui/primitives'
import { useAuth } from '@/context/AuthContext'

export function StoreLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only z-50 bg-forest-800 px-4 py-2 text-ivory focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <Header />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
      <ScrollRestoration />
    </div>
  )
}

/** Shows children only to logged-in users; others are sent to /login and back afterwards.
 * (A UX convenience only: the API itself rejects unauthenticated requests.) */
export function RequireAuth({ children, admin = false }: { children: React.ReactNode; admin?: boolean }) {
  const { status, user } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <Spinner className="min-h-[50vh]" />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />
  return <>{children}</>
}
