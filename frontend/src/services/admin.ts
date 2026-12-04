import { api } from '@/lib/api'
import type {
  AdminOrderSummary,
  Category,
  Coupon,
  Customer,
  DashboardStats,
  InventoryMovement,
  InventoryRow,
  Order,
  OrderStatus,
  Page,
  ProductDetail,
  ProductInput,
  ProductSummary,
} from '@/types/api'

export async function fetchStats(): Promise<DashboardStats> {
  const { data } = await api.get<DashboardStats>('/admin/stats')
  return data
}

export async function fetchAdminProducts(params: {
  q?: string
  category?: string
  page?: number
}): Promise<Page<ProductSummary>> {
  const { data } = await api.get<Page<ProductSummary>>('/admin/products', { params })
  return data
}

export async function saveProduct(input: ProductInput, id?: number): Promise<ProductDetail> {
  const { data } = id
    ? await api.put<ProductDetail>(`/products/${id}`, input)
    : await api.post<ProductDetail>('/products', input)
  return data
}

export async function deactivateProduct(id: number) {
  await api.delete(`/products/${id}`)
}

export async function uploadImage(file: File): Promise<string> {
  const form = new FormData()
  form.append('file', file)
  const { data } = await api.post<{ url: string }>('/admin/uploads', form)
  return data.url
}

export type CategoryInput = {
  name: string
  local_name?: string | null
  slug?: string | null
  description?: string | null
  image_url?: string | null
  sort_order: number
}

export async function saveCategory(input: CategoryInput, id?: number): Promise<Category> {
  const { data } = id
    ? await api.put<Category>(`/categories/${id}`, input)
    : await api.post<Category>('/categories', input)
  return data
}

export async function deleteCategory(id: number) {
  await api.delete(`/categories/${id}`)
}

export async function fetchAdminOrders(params: {
  status?: OrderStatus | ''
  q?: string
  page?: number
}): Promise<Page<AdminOrderSummary>> {
  const { data } = await api.get<Page<AdminOrderSummary>>('/admin/orders', {
    params: { ...params, status: params.status || undefined },
  })
  return data
}

export async function updateOrderStatus(id: number, status: OrderStatus): Promise<Order> {
  const { data } = await api.put<Order>(`/orders/${id}/status`, { status })
  return data
}

export async function fetchCustomers(params: {
  q?: string
  page?: number
}): Promise<Page<Customer>> {
  const { data } = await api.get<Page<Customer>>('/admin/customers', { params })
  return data
}

export async function setCustomerActive(id: number, is_active: boolean): Promise<Customer> {
  const { data } = await api.patch<Customer>(`/admin/customers/${id}`, { is_active })
  return data
}

export async function fetchInventory(params: {
  q?: string
  low_stock?: boolean
  page?: number
}): Promise<Page<InventoryRow>> {
  const { data } = await api.get<Page<InventoryRow>>('/admin/inventory', { params })
  return data
}

export async function adjustStock(
  variantId: number,
  input: { quantity_change: number; reason: 'restock' | 'adjustment'; note?: string },
): Promise<InventoryRow> {
  const { data } = await api.post<InventoryRow>(`/admin/inventory/${variantId}/adjust`, input)
  return data
}

export async function fetchMovements(variantId: number): Promise<InventoryMovement[]> {
  const { data } = await api.get<InventoryMovement[]>(`/admin/inventory/${variantId}/movements`)
  return data
}

export async function fetchCoupons(): Promise<Coupon[]> {
  const { data } = await api.get<Coupon[]>('/admin/coupons')
  return data
}

export type CouponInput = {
  code: string
  description?: string | null
  discount_type: 'percent' | 'fixed'
  value: string
  min_order_amount: string
  max_discount_amount?: string | null
  usage_limit?: number | null
  expires_at?: string | null
  is_active: boolean
}

export async function saveCoupon(input: CouponInput, id?: number): Promise<Coupon> {
  const { data } = id
    ? await api.put<Coupon>(`/admin/coupons/${id}`, input)
    : await api.post<Coupon>('/admin/coupons', input)
  return data
}

export async function deleteCoupon(id: number) {
  await api.delete(`/admin/coupons/${id}`)
}
