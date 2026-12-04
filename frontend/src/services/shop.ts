import { api } from '@/lib/api'
import type {
  Address,
  Cart,
  CouponCheck,
  Order,
  OrderSummary,
  Page,
  PaymentMethod,
  PaymentOption,
  ShippingDetails,
  TokenResponse,
  User,
} from '@/types/api'

// ------------------------------------------------------------------ auth

export async function login(email: string, password: string): Promise<TokenResponse> {
  const { data } = await api.post<TokenResponse>('/auth/login', { email, password })
  return data
}

export async function register(input: {
  full_name: string
  email: string
  phone?: string
  password: string
}): Promise<TokenResponse> {
  const { data } = await api.post<TokenResponse>('/auth/register', {
    ...input,
    phone: input.phone || null,
  })
  return data
}

export async function fetchMe(): Promise<User> {
  const { data } = await api.get<User>('/auth/me')
  return data
}

export async function updateProfile(input: { full_name: string; phone: string | null }) {
  const { data } = await api.put<User>('/auth/me', input)
  return data
}

export async function changePassword(current_password: string, new_password: string) {
  await api.post('/auth/change-password', { current_password, new_password })
}

export async function fetchAddresses(): Promise<Address[]> {
  const { data } = await api.get<Address[]>('/auth/me/addresses')
  return data
}

export type AddressInput = Omit<Address, 'id'>

export async function saveAddress(input: AddressInput, id?: number): Promise<Address> {
  const { data } = id
    ? await api.put<Address>(`/auth/me/addresses/${id}`, input)
    : await api.post<Address>('/auth/me/addresses', input)
  return data
}

export async function deleteAddress(id: number) {
  await api.delete(`/auth/me/addresses/${id}`)
}

// ------------------------------------------------------------------ cart

export type GuestItem = { variant_id: number; quantity: number }

export async function fetchCart(): Promise<Cart> {
  const { data } = await api.get<Cart>('/cart')
  return data
}

export async function previewGuestCart(items: GuestItem[]): Promise<Cart> {
  const { data } = await api.post<Cart>('/cart/preview', { items })
  return data
}

export async function addCartItem(variant_id: number, quantity: number): Promise<Cart> {
  const { data } = await api.post<Cart>('/cart/items', { variant_id, quantity })
  return data
}

export async function updateCartItem(
  id: number,
  change: { quantity?: number; variant_id?: number },
): Promise<Cart> {
  const { data } = await api.put<Cart>(`/cart/items/${id}`, change)
  return data
}

export async function removeCartItem(id: number): Promise<Cart> {
  const { data } = await api.delete<Cart>(`/cart/items/${id}`)
  return data
}

export async function mergeGuestCart(items: GuestItem[]): Promise<Cart> {
  const { data } = await api.post<Cart>('/cart/merge', { items })
  return data
}

// ------------------------------------------------------------------ checkout & orders

export async function fetchPaymentOptions(): Promise<PaymentOption[]> {
  const { data } = await api.get<PaymentOption[]>('/checkout/payment-options')
  return data
}

export async function checkCoupon(code: string): Promise<CouponCheck> {
  const { data } = await api.post<CouponCheck>('/checkout/coupon', { code })
  return data
}

export async function placeOrder(input: {
  shipping: ShippingDetails
  payment_method: PaymentMethod
  coupon_code?: string | null
  notes?: string | null
  save_address: boolean
}): Promise<Order> {
  const { data } = await api.post<Order>('/orders', input)
  return data
}

export async function fetchMyOrders(page = 1): Promise<Page<OrderSummary>> {
  const { data } = await api.get<Page<OrderSummary>>('/orders', { params: { page } })
  return data
}

export async function fetchOrder(idOrNumber: string | number): Promise<Order> {
  const { data } = await api.get<Order>(`/orders/${idOrNumber}`)
  return data
}

export async function cancelOrder(id: number): Promise<Order> {
  const { data } = await api.post<Order>(`/orders/${id}/cancel`)
  return data
}

export async function fetchStoreConfig(): Promise<{
  shipping_fee: string
  free_shipping_threshold: string
  max_quantity_per_item: number
}> {
  const { data } = await api.get('/store/config')
  return data
}
