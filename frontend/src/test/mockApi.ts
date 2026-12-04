/**
 * An in-memory fake of the FastAPI backend for component tests.
 *
 * It plugs into the real axios instance through `api.defaults.adapter`, so the
 * code under test (services, interceptors, contexts, pages) runs unchanged; only
 * the network hop is replaced. Every request is recorded in `server.requests`, so
 * tests can assert *what the frontend sent*, e.g. that an order carries no prices.
 *
 * Like the real server, this fake computes all prices itself from the catalog.
 */
import { AxiosError, AxiosHeaders } from 'axios'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'

import { api } from '@/lib/api'
import { admin, categories, customer, productDetail, products } from '@/test/fixtures'
import type { Cart, CartLine, Order, User } from '@/types/api'

export const PASSWORD = 'Secret123'
const SHIPPING = 250
const FREE_AT = 5000

type Line = { id: number; variant_id: number; quantity: number }
export type RecordedRequest = { method: string; url: string; params: Record<string, unknown>; body: unknown }

const money = (n: number) => n.toFixed(2)

function findVariant(variantId: number) {
  for (const p of products) {
    const v = p.variants.find((x) => x.id === variantId)
    if (v) return { product: p, variant: v }
  }
  return undefined
}

export function priceCart(lines: { id: number | null; variant_id: number; quantity: number }[]): Cart {
  const items: CartLine[] = []
  for (const line of lines) {
    const found = findVariant(line.variant_id)
    if (!found) continue
    const { product, variant } = found
    items.push({
      id: line.id,
      variant_id: variant.id,
      product_id: product.id,
      product_name: product.name,
      product_slug: product.slug,
      image_url: null,
      weight_label: variant.weight_label,
      unit_price: variant.price,
      compare_at_price: variant.compare_at_price,
      quantity: line.quantity,
      line_total: money(Number(variant.price) * line.quantity),
      stock_quantity: variant.stock_quantity,
      available_variants: product.variants.map((v) => ({
        id: v.id,
        weight_label: v.weight_label,
        price: v.price,
        stock_quantity: v.stock_quantity,
      })),
      issue: null,
    })
  }
  const subtotal = items.reduce((sum, i) => sum + Number(i.line_total), 0)
  const shipping = subtotal === 0 || subtotal >= FREE_AT ? 0 : SHIPPING
  return {
    items,
    item_count: items.reduce((sum, i) => sum + i.quantity, 0),
    subtotal: money(subtotal),
    shipping_fee: money(shipping),
    total: money(subtotal + shipping),
    free_shipping_threshold: money(FREE_AT),
    amount_to_free_shipping: money(Math.max(0, FREE_AT - subtotal)),
    has_issues: false,
  }
}

class HttpError {
  status: number
  detail: unknown
  constructor(status: number, detail: unknown) {
    this.status = status
    this.detail = detail
  }
}

export function createFakeServer() {
  const users: User[] = [customer, admin]
  const carts = new Map<number, Line[]>()
  const orders: Order[] = []
  const requests: RecordedRequest[] = []
  let nextLineId = 100

  const cartOf = (user: User) => {
    if (!carts.has(user.id)) carts.set(user.id, [])
    return carts.get(user.id)!
  }

  const addToCart = (user: User, variant_id: number, quantity: number) => {
    const lines = cartOf(user)
    const existing = lines.find((l) => l.variant_id === variant_id)
    if (existing) existing.quantity = Math.min(20, existing.quantity + quantity)
    else lines.push({ id: nextLineId++, variant_id, quantity })
  }

  function currentUser(config: InternalAxiosRequestConfig): User | undefined {
    const header = AxiosHeaders.from(config.headers).get('Authorization')
    const match = /^Bearer token-(\d+)$/.exec(String(header ?? ''))
    return match ? users.find((u) => u.id === Number(match[1])) : undefined
  }

  function requireUser(config: InternalAxiosRequestConfig): User {
    const user = currentUser(config)
    if (!user) throw new HttpError(401, 'Not authenticated')
    return user
  }

  function handle(method: string, url: string, params: Record<string, unknown>, body: any, config: InternalAxiosRequestConfig): unknown {
    let m: RegExpExecArray | null

    // ---------------------------------------------------------------- catalog
    if (method === 'get' && url === '/categories') return categories
    if (method === 'get' && url === '/products') {
      let list = products.filter((p) => p.is_active)
      if (params.q) list = list.filter((p) => p.name.toLowerCase().includes(String(params.q).toLowerCase()))
      if (params.category) list = list.filter((p) => p.category.slug === params.category)
      if (params.in_stock) list = list.filter((p) => p.variants.some((v) => v.stock_quantity > 0))
      if (params.on_sale) list = list.filter((p) => p.variants.some((v) => v.compare_at_price))
      if (params.bestseller) list = list.filter((p) => p.is_bestseller)
      const lowest = (p: (typeof products)[number]) => Math.min(...p.variants.map((v) => Number(v.price)))
      if (params.min_price !== undefined) list = list.filter((p) => lowest(p) >= Number(params.min_price))
      if (params.max_price !== undefined) list = list.filter((p) => lowest(p) <= Number(params.max_price))
      return { items: list, total: list.length, page: 1, page_size: 12, pages: 1 }
    }
    if (method === 'get' && (m = /^\/products\/(\d+)\/(related|reviews)$/.exec(url))) return []
    if (method === 'get' && (m = /^\/products\/([\w-]+)$/.exec(url))) {
      const product = productDetail(m[1])
      if (!product) throw new HttpError(404, 'Product not found')
      return product
    }
    if (method === 'get' && url === '/reviews/highlights') return []
    if (method === 'get' && url === '/store/config')
      return { shipping_fee: money(SHIPPING), free_shipping_threshold: money(FREE_AT), max_quantity_per_item: 20 }
    if (method === 'post' && url === '/newsletter/subscribe') return { detail: 'Subscribed' }

    // ---------------------------------------------------------------- auth
    if (method === 'post' && url === '/auth/login') {
      const user = users.find((u) => u.email === body.email)
      if (!user || body.password !== PASSWORD) throw new HttpError(401, 'Incorrect email or password.')
      return { access_token: `token-${user.id}`, token_type: 'bearer', user }
    }
    if (method === 'post' && url === '/auth/register') {
      if (users.some((u) => u.email === body.email))
        throw new HttpError(409, 'An account with this email already exists.')
      const user: User = {
        id: users.length + 100,
        full_name: body.full_name,
        email: body.email,
        phone: body.phone,
        role: 'customer',
        created_at: new Date().toISOString(),
      }
      users.push(user)
      return { access_token: `token-${user.id}`, token_type: 'bearer', user }
    }
    if (method === 'get' && url === '/auth/me') return requireUser(config)
    if (method === 'get' && url === '/auth/me/addresses') return requireUser(config) && []

    // ---------------------------------------------------------------- cart
    if (method === 'post' && url === '/cart/preview')
      return priceCart(body.items.map((i: Line) => ({ ...i, id: null })))
    if (method === 'get' && url === '/cart') return priceCart(cartOf(requireUser(config)))
    if (method === 'post' && url === '/cart/items') {
      const user = requireUser(config)
      addToCart(user, body.variant_id, body.quantity)
      return priceCart(cartOf(user))
    }
    if (method === 'post' && url === '/cart/merge') {
      const user = requireUser(config)
      for (const item of body.items) addToCart(user, item.variant_id, item.quantity)
      return priceCart(cartOf(user))
    }
    if ((m = /^\/cart\/items\/(\d+)$/.exec(url))) {
      const user = requireUser(config)
      const lines = cartOf(user)
      const line = lines.find((l) => l.id === Number(m![1]))
      if (!line) throw new HttpError(404, 'Cart item not found')
      if (method === 'delete') lines.splice(lines.indexOf(line), 1)
      if (method === 'put') {
        if (body.quantity !== undefined) line.quantity = body.quantity
        if (body.variant_id !== undefined) line.variant_id = body.variant_id
      }
      return priceCart(lines)
    }

    // ---------------------------------------------------------------- checkout
    if (method === 'get' && url === '/checkout/payment-options')
      return [
        { method: 'cod', label: 'Cash on Delivery', description: 'Pay the rider in cash.', available: true },
        { method: 'online', label: 'Online payment', description: 'Coming soon.', available: false },
      ]
    if (method === 'post' && url === '/orders') {
      const user = requireUser(config)
      const cart = priceCart(cartOf(user))
      const order: Order = {
        id: orders.length + 1,
        order_number: `NN-261203-${String(orders.length + 1).padStart(4, '0')}`,
        subtotal: cart.subtotal,
        shipping_fee: cart.shipping_fee,
        discount_amount: '0.00',
        total_amount: cart.total,
        coupon_code: null,
        payment_method: 'cod',
        payment_status: 'pending',
        order_status: 'pending',
        shipping_full_name: body.shipping.full_name,
        shipping_phone: body.shipping.phone,
        shipping_email: body.shipping.email,
        shipping_address: body.shipping.address,
        shipping_city: body.shipping.city,
        shipping_postal_code: body.shipping.postal_code ?? null,
        notes: body.notes,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        items: cart.items.map((i, n) => ({
          id: n + 1,
          product_variant_id: i.variant_id,
          product_id_snapshot: i.product_id,
          product_name_snapshot: i.product_name,
          product_slug_snapshot: i.product_slug,
          image_url_snapshot: null,
          weight_snapshot: i.weight_label,
          sku_snapshot: null,
          unit_price: i.unit_price,
          quantity: i.quantity,
          subtotal: i.line_total,
        })),
        allowed_next_statuses: [],
        can_cancel: true,
      }
      orders.push(order)
      carts.set(user.id, [])
      return order
    }
    if (method === 'get' && (m = /^\/orders\/([\w-]+)$/.exec(url))) {
      requireUser(config)
      const order = orders.find((o) => o.order_number === m![1] || String(o.id) === m![1])
      if (!order) throw new HttpError(404, 'Order not found')
      return order
    }

    // ---------------------------------------------------------------- admin
    if (url.startsWith('/admin')) {
      const user = requireUser(config)
      if (user.role !== 'admin') throw new HttpError(403, 'Admin access required')
      if (url === '/admin/stats')
        return {
          total_sales: '12000.00',
          total_orders: 3,
          total_customers: 2,
          active_products: 3,
          pending_orders: 1,
          low_stock_variants: 0,
          average_order_value: '4000.00',
          sales_last_30_days: [],
          orders_by_status: [],
          top_products: [],
          sales_by_category: [],
          recent_orders: [],
        }
    }

    throw new HttpError(404, `Fake server has no route for ${method.toUpperCase()} ${url}`)
  }

  const adapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    const method = (config.method ?? 'get').toLowerCase()
    const url = config.url ?? ''
    const params = (config.params ?? {}) as Record<string, unknown>
    const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
    requests.push({ method, url, params, body })
    const respond = (status: number, data: unknown): AxiosResponse => ({
      status,
      statusText: String(status),
      data,
      headers: {},
      config,
    })
    try {
      return respond(200, handle(method, url, params, body, config))
    } catch (error) {
      if (!(error instanceof HttpError)) throw error
      const response = respond(error.status, { detail: error.detail })
      throw new AxiosError(`Request failed with status ${error.status}`, 'ERR_BAD_REQUEST', config, null, response)
    }
  }

  return {
    requests,
    orders,
    carts,
    /** Requests matching a method and path, newest last. */
    find: (method: string, url: string) => requests.filter((r) => r.method === method && r.url === url),
    install() {
      api.defaults.adapter = adapter
    },
  }
}

export type FakeServer = ReturnType<typeof createFakeServer>

export function loginAs(user: User) {
  localStorage.setItem('nn_token', `token-${user.id}`)
}
