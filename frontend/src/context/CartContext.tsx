/**
 * The shopping cart, for guests and logged-in customers alike.
 *
 * - Logged in: the cart lives in PostgreSQL (cart_items table). Every change is an
 *   API call, and the API answers with the freshly priced cart.
 * - Guest: only {variant_id, quantity} pairs are kept in localStorage. They are
 *   priced by POST /api/cart/preview, so even guests see server-calculated prices.
 * - On login, the guest items are merged into the account cart (POST /api/cart/merge).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { errorMessage } from '@/lib/api'
import * as shop from '@/services/shop'
import type { GuestItem } from '@/services/shop'
import type { Cart, CartLine } from '@/types/api'

const GUEST_KEY = 'nn_guest_cart'
const MAX_PER_ITEM = 20

const EMPTY_CART: Cart = {
  items: [],
  item_count: 0,
  subtotal: '0.00',
  shipping_fee: '0.00',
  total: '0.00',
  free_shipping_threshold: '5000.00',
  amount_to_free_shipping: '0.00',
  has_issues: false,
}

function readGuestItems(): GuestItem[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(GUEST_KEY) ?? '[]')
    return Array.isArray(parsed)
      ? parsed.filter((i) => Number.isInteger(i?.variant_id) && Number.isInteger(i?.quantity))
      : []
  } catch {
    return []
  }
}

interface CartApi {
  cart: Cart
  isLoading: boolean
  isUpdating: boolean
  isDrawerOpen: boolean
  openDrawer: () => void
  closeDrawer: () => void
  addItem: (variantId: number, quantity: number, label?: string) => Promise<boolean>
  updateLine: (line: CartLine, change: { quantity?: number; variant_id?: number }) => Promise<void>
  removeLine: (line: CartLine) => Promise<void>
}

const CartContext = createContext<CartApi | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, status } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [guestItems, setGuestItems] = useState<GuestItem[]>(readGuestItems)
  const [isDrawerOpen, setDrawerOpen] = useState(false)
  const mergedFor = useRef<number | null>(null)

  useEffect(() => {
    localStorage.setItem(GUEST_KEY, JSON.stringify(guestItems))
  }, [guestItems])

  const isGuest = status === 'guest'
  const cartKey = user ? ['cart', user.id] : ['cart', 'guest', guestItems]

  const query = useQuery({
    queryKey: cartKey,
    enabled: status !== 'loading',
    queryFn: () => {
      if (user) return shop.fetchCart()
      return guestItems.length ? shop.previewGuestCart(guestItems) : Promise.resolve(EMPTY_CART)
    },
    placeholderData: (previous) => previous,
  })

  // After logging in, move the guest cart into the account cart (once per login).
  useEffect(() => {
    if (!user || mergedFor.current === user.id) return
    mergedFor.current = user.id
    if (guestItems.length === 0) return
    shop
      .mergeGuestCart(guestItems)
      .then(async (cart) => {
        // A GET /cart started at login may still be in flight; its (pre-merge) answer
        // must not overwrite the merged cart, so cancel it before storing ours.
        await queryClient.cancelQueries({ queryKey: ['cart', user.id] })
        queryClient.setQueryData(['cart', user.id], cart)
        setGuestItems([])
      })
      .catch((error) => toast.error(errorMessage(error)))
  }, [user, guestItems, queryClient, toast])

  useEffect(() => {
    if (!user) mergedFor.current = null
  }, [user])

  const setServerCart = useCallback(
    (cart: Cart) => {
      if (user) queryClient.setQueryData(['cart', user.id], cart)
    },
    [queryClient, user],
  )

  const mutation = useMutation({
    mutationFn: async (action: () => Promise<Cart | void>) => action(),
    onSuccess: (cart) => {
      if (cart) setServerCart(cart)
    },
  })

  const addItem = useCallback<CartApi['addItem']>(
    async (variantId, quantity, label) => {
      try {
        if (isGuest) {
          setGuestItems((items) => {
            const existing = items.find((i) => i.variant_id === variantId)
            if (existing) {
              return items.map((i) =>
                i.variant_id === variantId
                  ? { ...i, quantity: Math.min(i.quantity + quantity, MAX_PER_ITEM) }
                  : i,
              )
            }
            return [...items, { variant_id: variantId, quantity }]
          })
        } else {
          await mutation.mutateAsync(() => shop.addCartItem(variantId, quantity))
        }
        toast.success(label ? `${label} added to your cart` : 'Added to your cart')
        setDrawerOpen(true)
        return true
      } catch (error) {
        toast.error(errorMessage(error))
        return false
      }
    },
    [isGuest, mutation, toast],
  )

  const updateLine = useCallback<CartApi['updateLine']>(
    async (line, change) => {
      try {
        if (isGuest || line.id === null) {
          setGuestItems((items) => {
            const quantity = change.quantity ?? line.quantity
            const target = change.variant_id ?? line.variant_id
            const others = items.filter(
              (i) => i.variant_id !== line.variant_id && i.variant_id !== target,
            )
            const twin = items.find(
              (i) => i.variant_id === target && target !== line.variant_id,
            )
            const total = Math.min(quantity + (twin?.quantity ?? 0), MAX_PER_ITEM)
            const updated = { variant_id: target, quantity: total }
            // Keep the line in its original position.
            const index = items.findIndex((i) => i.variant_id === line.variant_id)
            const result = [...others]
            result.splice(Math.max(0, Math.min(index, result.length)), 0, updated)
            return result
          })
        } else {
          await mutation.mutateAsync(() => shop.updateCartItem(line.id as number, change))
        }
      } catch (error) {
        toast.error(errorMessage(error))
      }
    },
    [isGuest, mutation, toast],
  )

  const removeLine = useCallback<CartApi['removeLine']>(
    async (line) => {
      try {
        if (isGuest || line.id === null) {
          setGuestItems((items) => items.filter((i) => i.variant_id !== line.variant_id))
        } else {
          await mutation.mutateAsync(() => shop.removeCartItem(line.id as number))
        }
      } catch (error) {
        toast.error(errorMessage(error))
      }
    },
    [isGuest, mutation, toast],
  )

  const value = useMemo<CartApi>(
    () => ({
      cart: query.data ?? EMPTY_CART,
      isLoading: query.isLoading,
      isUpdating: mutation.isPending || query.isFetching,
      isDrawerOpen,
      openDrawer: () => setDrawerOpen(true),
      closeDrawer: () => setDrawerOpen(false),
      addItem,
      updateLine,
      removeLine,
    }),
    [query.data, query.isLoading, query.isFetching, mutation.isPending, isDrawerOpen,
      addItem, updateLine, removeLine],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartApi {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>')
  return ctx
}
