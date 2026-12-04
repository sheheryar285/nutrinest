/** Small, hand-written catalog used by the frontend tests (not the real seed data). */
import type { Category, ProductDetail, ProductSummary, User, Variant } from '@/types/api'

function variant(id: number, grams: number, price: string, stock = 50, compareAt: string | null = null): Variant {
  return {
    id,
    weight_grams: grams,
    weight_label: grams >= 1000 ? `${grams / 1000}kg` : `${grams}g`,
    price,
    compare_at_price: compareAt,
    stock_quantity: stock,
    sku: `SKU-${id}`,
    is_active: true,
  }
}

export const categories: Category[] = [
  { id: 1, name: 'Almonds', local_name: 'Badam', slug: 'almonds', description: 'Crunchy almonds.', image_url: null, sort_order: 1, product_count: 2 },
  { id: 2, name: 'Dates', local_name: 'Khajoor', slug: 'dates', description: 'Soft dates.', image_url: null, sort_order: 2, product_count: 1 },
]

const almonds = { id: 1, name: 'Almonds', slug: 'almonds' }
const dates = { id: 2, name: 'Dates', slug: 'dates' }

export const products: ProductSummary[] = [
  {
    id: 1,
    name: 'Mamra Almonds',
    slug: 'mamra-almonds',
    short_description: 'The finest almonds.',
    image_url: null,
    category: almonds,
    is_featured: true,
    is_bestseller: true,
    is_active: true,
    variants: [variant(11, 250, '2450.00'), variant(12, 500, '4700.00'), variant(13, 1000, '9000.00', 0)],
    rating_average: 4.8,
    rating_count: 12,
  },
  {
    id: 2,
    name: 'California Almonds',
    slug: 'california-almonds',
    short_description: 'Everyday almonds.',
    image_url: null,
    category: almonds,
    is_featured: false,
    is_bestseller: false,
    is_active: true,
    variants: [variant(21, 250, '950.00', 40, '1100.00'), variant(22, 500, '1800.00')],
    rating_average: null,
    rating_count: 0,
  },
  {
    id: 3,
    name: 'Ajwa Dates',
    slug: 'ajwa-dates',
    short_description: 'Soft Madinah dates.',
    image_url: null,
    category: dates,
    is_featured: true,
    is_bestseller: false,
    is_active: true,
    variants: [variant(31, 500, '3200.00')],
    rating_average: 4.5,
    rating_count: 4,
  },
]

export function productDetail(slug: string): ProductDetail | undefined {
  const p = products.find((x) => x.slug === slug || String(x.id) === slug)
  if (!p) return undefined
  return {
    ...p,
    description: `${p.name} description.`,
    origin: 'Pakistan',
    ingredients: p.name,
    shelf_life: '6 months',
    storage: 'Cool, dry place',
    images: [],
    created_at: '2026-01-01T00:00:00Z',
  }
}

export const customer: User = {
  id: 7,
  full_name: 'Test Customer',
  email: 'test.customer@example.com',
  phone: '03001234567',
  role: 'customer',
  created_at: '2026-01-01T00:00:00Z',
}

export const admin: User = {
  id: 1,
  full_name: 'Store Admin',
  email: 'admin@example.com',
  phone: null,
  role: 'admin',
  created_at: '2026-01-01T00:00:00Z',
}
