import { Link, useParams } from 'react-router'

import { ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/primitives'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

/** Static content pages linked from the footer. Business details are illustrative. */
const PAGES: Record<string, { title: string; eyebrow: string; body: { heading?: string; text: string }[] }> = {
  about: {
    eyebrow: 'Our story',
    title: 'Good food starts at the source',
    body: [
      { text: 'NutriNest began with a simple frustration: the dry fruits on supermarket shelves were often stale, dusty or mixed with broken pieces. We wanted the kind our grandparents bought each winter, fresh from the valleys.' },
      { heading: 'How we work', text: 'We buy directly from growers and trusted importers, sort every batch by hand in Lahore and pack in small quantities every week. That is why our almonds snap, our apricots taste of apricot and our dates are soft.' },
      { heading: 'A demonstration store', text: 'This website is a portfolio demonstration. Product prices, stock levels and reviews are sample data, not real supplier prices.' },
    ],
  },
  shipping: {
    eyebrow: 'Delivery',
    title: 'Delivery & shipping',
    body: [
      { heading: 'Delivery charges', text: 'Standard delivery is Rs 250 per order. Orders of Rs 5,000 or more ship free anywhere in Pakistan.' },
      { heading: 'Delivery times', text: 'Lahore: 1–2 working days. Karachi, Islamabad and Rawalpindi: 2–3 working days. Other cities: 3–5 working days.' },
      { heading: 'Cash on Delivery', text: 'Pay in cash when your parcel arrives. Our courier partner will call you before delivery to confirm.' },
      { heading: 'Tracking', text: 'Track every order from My account → Orders. You can cancel an order yourself until it is being processed.' },
    ],
  },
  returns: {
    eyebrow: 'Our promise',
    title: 'Freshness promise & returns',
    body: [
      { text: 'Because our products are food, we cannot accept returns of opened packs. But if anything arrives damaged, stale or not as described, we will replace it or refund you. Contact us within 3 days of delivery with your order number and a photo.' },
      { heading: 'Cancellations', text: 'You can cancel an order from your account while it is Pending or Confirmed. Once it is being processed or has shipped, please contact us.' },
    ],
  },
  faq: {
    eyebrow: 'Help',
    title: 'Frequently asked questions',
    body: [
      { heading: 'How should I store dry fruits?', text: 'In an airtight container in a cool, dry place. In summer, nuts keep their freshness longest in the refrigerator.' },
      { heading: 'Are your apricots treated with sulphur?', text: 'Our Hunza apricots are sun-dried without sulphur, which is why they are darker. The golden pitted apricots contain sulphur dioxide as a preservative; this is listed on the product page.' },
      { heading: 'Can I order gift boxes in bulk?', text: 'Yes. For corporate and wedding orders, contact us for custom packing and pricing.' },
      { heading: 'Do you deliver outside Pakistan?', text: 'Not at the moment. We deliver to all cities within Pakistan.' },
    ],
  },
  contact: {
    eyebrow: 'Contact',
    title: 'We would love to hear from you',
    body: [
      { text: 'Email: hello@nutrinest.example · Phone / WhatsApp: 0300 0000000 (demo number)' },
      { text: 'Customer care hours: Monday to Saturday, 10am – 7pm PKT.' },
      { text: 'Address: Gulberg III, Lahore, Pakistan (illustrative address for this demo store).' },
    ],
  },
  privacy: {
    eyebrow: 'Legal',
    title: 'Privacy policy',
    body: [
      { text: 'We collect only what we need to deliver your order: your name, contact details and delivery address. Passwords are stored as secure one-way hashes and are never visible to our staff.' },
      { text: 'We never sell your personal data. Newsletter emails are only sent if you subscribe, and you can unsubscribe at any time.' },
    ],
  },
}

export function InfoPage() {
  const { slug = '' } = useParams()
  const page = PAGES[slug]
  useDocumentTitle(page?.title ?? 'Page not found')
  if (!page) return <NotFoundPage />
  return (
    <article className="container-page max-w-3xl py-16 sm:py-20">
      <p className="eyebrow">{page.eyebrow}</p>
      <h1 className="mt-3 text-4xl sm:text-5xl">{page.title}</h1>
      <div className="mt-10 space-y-8">
        {page.body.map((section, i) => (
          <section key={i}>
            {section.heading && <h2 className="mb-2 text-2xl">{section.heading}</h2>}
            <p className="text-[1.05rem] leading-relaxed text-ink-700">{section.text}</p>
          </section>
        ))}
      </div>
      <p className="mt-14 text-sm text-ink-500">
        Still have a question? <Link to="/pages/contact" className="link-underline text-forest-800">Contact us</Link>.
      </p>
    </article>
  )
}

export function NotFoundPage() {
  useDocumentTitle('Page not found')
  return (
    <div className="container-page py-16">
      <EmptyState title="We couldn't find that page" action={<ButtonLink to="/shop">Browse the shop</ButtonLink>}>
        The link may be broken, or the page may have moved.
      </EmptyState>
    </div>
  )
}
