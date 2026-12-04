/** Service functions: one function per backend endpoint. Components call these
 * (through React Query) instead of building URLs themselves. */
import { api } from '@/lib/api'
import type {
  Category,
  Page,
  ProductDetail,
  ProductSummary,
  Review,
  ReviewHighlight,
} from '@/types/api'

export type ProductSort =
  | 'featured'
  | 'newest'
  | 'price_asc'
  | 'price_desc'
  | 'name'
  | 'popular'
  | 'rating'

export interface ProductQuery {
  q?: string
  category?: string
  min_price?: number
  max_price?: number
  featured?: boolean
  bestseller?: boolean
  on_sale?: boolean
  in_stock?: boolean
  sort?: ProductSort
  page?: number
  page_size?: number
}

export async function fetchProducts(params: ProductQuery): Promise<Page<ProductSummary>> {
  const { data } = await api.get<Page<ProductSummary>>('/products', { params })
  return data
}

export async function fetchProduct(idOrSlug: string | number): Promise<ProductDetail> {
  const { data } = await api.get<ProductDetail>(`/products/${idOrSlug}`)
  return data
}

export async function fetchRelated(productId: number): Promise<ProductSummary[]> {
  const { data } = await api.get<ProductSummary[]>(`/products/${productId}/related`)
  return data
}

export async function fetchCategories(): Promise<Category[]> {
  const { data } = await api.get<Category[]>('/categories')
  return data
}

export async function fetchReviews(productId: number): Promise<Review[]> {
  const { data } = await api.get<Review[]>(`/products/${productId}/reviews`)
  return data
}

export async function postReview(
  productId: number,
  review: { rating: number; title?: string; body: string },
): Promise<Review> {
  const { data } = await api.post<Review>(`/products/${productId}/reviews`, review)
  return data
}

export async function fetchReviewHighlights(): Promise<ReviewHighlight[]> {
  const { data } = await api.get<ReviewHighlight[]>('/reviews/highlights', {
    params: { limit: 6 },
  })
  return data
}

export async function subscribeNewsletter(email: string): Promise<string> {
  const { data } = await api.post<{ detail: string }>('/newsletter/subscribe', { email })
  return data.detail
}
