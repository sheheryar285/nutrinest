/**
 * TypeScript types mirroring the FastAPI response schemas (backend/app/schemas).
 *
 * Money arrives as a string such as "2450.00". JSON numbers are floating point, so
 * the API sends exact decimal strings; we only convert them to numbers for display.
 */

export type Money = string

export type UserRole = 'customer' | 'admin'
export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
export type PaymentMethod = 'cod' | 'online'
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded'

export interface Page<T> {
  items: T[]
  total: number
  page: number
  page_size: number
  pages: number
}

export interface User {
  id: number
  full_name: string
  email: string
  phone: string | null
  role: UserRole
  created_at: string
}

export interface TokenResponse {
  access_token: string
  token_type: string
  user: User
}

export interface Address {
  id: number
  label: string
  full_name: string
  phone: string
  address: string
  city: string
  postal_code: string | null
  is_default: boolean
}

export interface Category {
  id: number
  name: string
  local_name: string | null
  slug: string
  description: string | null
  image_url: string | null
  sort_order: number
  product_count: number
}

export interface Variant {
  id: number
  weight_grams: number
  weight_label: string
  price: Money
  compare_at_price: Money | null
  stock_quantity: number
  sku: string
  is_active: boolean
}

export interface ProductSummary {
  id: number
  name: string
  slug: string
  short_description: string | null
  image_url: string | null
  category: { id: number; name: string; slug: string }
  is_featured: boolean
  is_bestseller: boolean
  is_active: boolean
  variants: Variant[]
  rating_average: number | null
  rating_count: number
}

export interface ProductDetail extends ProductSummary {
  description: string | null
  origin: string | null
  ingredients: string | null
  shelf_life: string | null
  storage: string | null
  images: { id: number; url: string; alt_text: string | null; sort_order: number }[]
  created_at: string
}

export interface Review {
  id: number
  product_id: number
  author_name: string
  city: string | null
  rating: number
  title: string | null
  body: string
  is_verified_purchase: boolean
  is_sample: boolean
  created_at: string
}

export interface ReviewHighlight extends Review {
  product_name: string
  product_slug: string
}

export interface CartLine {
  id: number | null
  variant_id: number
  product_id: number
  product_name: string
  product_slug: string
  image_url: string | null
  weight_label: string
  unit_price: Money
  compare_at_price: Money | null
  quantity: number
  line_total: Money
  stock_quantity: number
  available_variants: { id: number; weight_label: string; price: Money; stock_quantity: number }[]
  issue: string | null
}

export interface Cart {
  items: CartLine[]
  item_count: number
  subtotal: Money
  shipping_fee: Money
  total: Money
  free_shipping_threshold: Money
  amount_to_free_shipping: Money
  has_issues: boolean
}

export interface OrderItem {
  id: number
  product_variant_id: number | null
  product_id_snapshot: number | null
  product_name_snapshot: string
  product_slug_snapshot: string | null
  image_url_snapshot: string | null
  weight_snapshot: string
  sku_snapshot: string | null
  unit_price: Money
  quantity: number
  subtotal: Money
}

export interface OrderSummary {
  id: number
  order_number: string
  order_status: OrderStatus
  payment_method: PaymentMethod
  payment_status: PaymentStatus
  total_amount: Money
  item_count: number
  created_at: string
}

export interface Order {
  id: number
  order_number: string
  subtotal: Money
  shipping_fee: Money
  discount_amount: Money
  total_amount: Money
  coupon_code: string | null
  payment_method: PaymentMethod
  payment_status: PaymentStatus
  order_status: OrderStatus
  shipping_full_name: string
  shipping_phone: string
  shipping_email: string
  shipping_address: string
  shipping_city: string
  shipping_postal_code: string | null
  notes: string | null
  created_at: string
  updated_at: string
  items: OrderItem[]
  allowed_next_statuses: OrderStatus[]
  can_cancel: boolean
}

export interface ShippingDetails {
  full_name: string
  phone: string
  email: string
  address: string
  city: string
  postal_code?: string
}

export interface PaymentOption {
  method: PaymentMethod
  label: string
  description: string
  available: boolean
}

export interface CouponCheck {
  code: string
  description: string | null
  discount_amount: Money
  subtotal: Money
  shipping_fee: Money
  total: Money
}

// ---------------------------------------------------------------- admin

export interface DashboardStats {
  total_sales: Money
  total_orders: number
  total_customers: number
  active_products: number
  pending_orders: number
  low_stock_variants: number
  average_order_value: Money
  sales_last_30_days: { day: string; revenue: Money; orders: number }[]
  orders_by_status: { status: OrderStatus; count: number }[]
  top_products: { product_id: number | null; name: string; units_sold: number; revenue: Money }[]
  sales_by_category: { category: string; revenue: Money }[]
  recent_orders: (OrderSummary & { customer_name: string })[]
}

export interface AdminOrderSummary extends OrderSummary {
  customer_name: string
  customer_email: string
  shipping_city: string
}

export interface Customer {
  id: number
  full_name: string
  email: string
  phone: string | null
  is_active: boolean
  created_at: string
  order_count: number
  total_spent: Money
}

export interface InventoryRow {
  variant_id: number
  product_id: number
  product_name: string
  product_is_active: boolean
  image_url: string | null
  weight_label: string
  sku: string
  price: Money
  stock_quantity: number
  is_active: boolean
}

export interface InventoryMovement {
  id: number
  product_variant_id: number
  quantity_change: number
  stock_after: number
  reason: 'initial' | 'sale' | 'cancellation' | 'restock' | 'adjustment'
  order_id: number | null
  note: string | null
  created_at: string
}

export interface Coupon {
  id: number
  code: string
  description: string | null
  discount_type: 'percent' | 'fixed'
  value: Money
  min_order_amount: Money
  max_discount_amount: Money | null
  usage_limit: number | null
  times_used: number
  expires_at: string | null
  is_active: boolean
  created_at: string
}

export interface ProductInput {
  category_id: number
  name: string
  slug?: string | null
  short_description?: string | null
  description?: string | null
  image_url?: string | null
  gallery: string[]
  origin?: string | null
  ingredients?: string | null
  shelf_life?: string | null
  storage?: string | null
  is_featured: boolean
  is_bestseller: boolean
  is_active: boolean
  variants: {
    id?: number
    weight_grams: number
    weight_label?: string | null
    price: string
    compare_at_price?: string | null
    stock_quantity: number
    sku?: string | null
    is_active: boolean
  }[]
}
