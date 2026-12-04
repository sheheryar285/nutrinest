import { Mail, MapPin, Phone } from 'lucide-react'
import { Link, useLocation } from 'react-router'

import { Logo } from '@/components/layout/Logo'
import { NewsletterForm } from '@/components/home/NewsletterForm'

const COLUMNS = [
  {
    title: 'Shop',
    links: [
      { to: '/shop', label: 'All products' },
      { to: '/shop/gift-boxes', label: 'Gift boxes' },
      { to: '/shop?bestseller=true', label: 'Best sellers' },
      { to: '/offers', label: 'Offers' },
    ],
  },
  {
    title: 'Help',
    links: [
      { to: '/pages/shipping', label: 'Delivery & shipping' },
      { to: '/pages/returns', label: 'Returns & freshness promise' },
      { to: '/pages/faq', label: 'FAQs' },
      { to: '/account/orders', label: 'Track your order' },
    ],
  },
  {
    title: 'NutriNest',
    links: [
      { to: '/pages/about', label: 'Our story' },
      { to: '/pages/contact', label: 'Contact us' },
      { to: '/pages/privacy', label: 'Privacy policy' },
    ],
  },
]

export function Footer() {
  // The homepage has its own newsletter section, so the footer one is hidden there.
  const { pathname } = useLocation()
  return (
    <footer className="mt-24 bg-forest-900 text-forest-100">
      <div className="container-page grid gap-12 py-16 lg:grid-cols-[1.3fr_2fr]">
        <div className="max-w-sm">
          <Logo tone="light" />
          <p className="mt-5 text-sm leading-relaxed text-forest-200">
            Premium dry fruits and nuts, hand-sorted and freshly packed in Lahore, delivered to your
            door anywhere in Pakistan.
          </p>
          <ul className="mt-6 space-y-2.5 text-sm text-forest-200">
            <li className="flex items-center gap-2.5">
              <MapPin className="size-4 text-gold-400" aria-hidden /> Gulberg III, Lahore
            </li>
            <li className="flex items-center gap-2.5">
              <Phone className="size-4 text-gold-400" aria-hidden /> 0300 0000000 (demo number)
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="size-4 text-gold-400" aria-hidden /> hello@nutrinest.example
            </li>
          </ul>
        </div>
        <div className="grid gap-10 sm:grid-cols-3">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h3 className="font-sans text-xs font-semibold tracking-[0.16em] text-gold-400 uppercase">
                {col.title}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.to}>
                    <Link to={link.to} className="text-sm text-forest-100 hover:text-white">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      {pathname !== '/' && (
      <div className="border-t border-white/10">
        <div className="container-page grid gap-6 py-10 md:grid-cols-2 md:items-center">
          <div>
            <p className="font-display text-xl text-ivory">Seasonal arrivals, first.</p>
            <p className="mt-1 text-sm text-forest-200">New harvests and member-only offers. No spam, ever.</p>
          </div>
          <NewsletterForm tone="dark" />
        </div>
      </div>
      )}
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-6 text-xs text-forest-200 sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} NutriNest. A demonstration store; prices and reviews are sample data.</p>
          <p>Prices in Pakistani Rupees (PKR). Cash on Delivery nationwide.</p>
        </div>
      </div>
    </footer>
  )
}
