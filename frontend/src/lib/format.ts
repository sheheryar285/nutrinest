import type { Money, OrderStatus, PaymentStatus } from '@/types/api'

const pkr = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 })
const pkrPaisa = new Intl.NumberFormat('en-PK', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** "2450.00" → "Rs 2,450";  "2450.50" → "Rs 2,450.50" */
export function formatPKR(value: Money | number): string {
  const amount = typeof value === 'number' ? value : Number(value)
  const hasPaisa = Math.round(amount * 100) % 100 !== 0
  return `Rs ${(hasPaisa ? pkrPaisa : pkr).format(amount)}`
}

export function formatDate(iso: string, withTime = false): string {
  return new Intl.DateTimeFormat('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  }).format(new Date(iso))
}

/** "+923001234567" → "0300 1234567" */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return ''
  const local = phone.replace(/^\+92/, '0')
  return local.length === 11 ? `${local.slice(0, 4)} ${local.slice(4)}` : local
}

export function discountPercent(price: Money, compareAt: Money | null): number | null {
  if (!compareAt) return null
  const p = Number(price)
  const c = Number(compareAt)
  return c > p ? Math.round(((c - p) / c) * 100) : null
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: 'Payment pending',
  paid: 'Paid',
  failed: 'Payment failed',
  refunded: 'Refunded',
}

export const PAYMENT_METHOD_LABEL = { cod: 'Cash on Delivery', online: 'Online payment' }

export const PAKISTAN_CITIES = [
  'Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar',
  'Quetta', 'Sialkot', 'Gujranwala', 'Hyderabad', 'Abbottabad', 'Bahawalpur', 'Sargodha',
  'Sukkur', 'Gilgit', 'Mardan', 'Sahiwal', 'Okara', 'Gujrat', 'Jhelum', 'Muzaffarabad',
]
