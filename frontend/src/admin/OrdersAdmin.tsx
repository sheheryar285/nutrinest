import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'

import { AdminHeader, AdminPager, Card } from '@/admin/AdminLayout'
import { OrderDetails, OrderProgress, StatusBadge } from '@/components/order/OrderDetails'
import { Button } from '@/components/ui/Button'
import { Badge, ErrorNotice, Spinner } from '@/components/ui/primitives'
import { useToast } from '@/context/ToastContext'
import { useDebounce, useDocumentTitle } from '@/hooks/useDocumentTitle'
import { errorMessage } from '@/lib/api'
import { formatDate, formatPKR, ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from '@/lib/format'
import { fetchAdminOrders, updateOrderStatus } from '@/services/admin'
import { fetchOrder } from '@/services/shop'
import type { OrderStatus } from '@/types/api'

const STATUSES: OrderStatus[] = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled']

export function OrdersAdminPage() {
  useDocumentTitle('Orders · Admin')
  const [params, setParams] = useSearchParams()
  const status = (params.get('status') ?? '') as OrderStatus | ''
  const [search, setSearch] = useState('')
  const q = useDebounce(search)
  const [page, setPage] = useState(1)
  const { data, isLoading, error, isPlaceholderData } = useQuery({
    queryKey: ['admin', 'orders', status, q, page],
    queryFn: () => fetchAdminOrders({ status, q: q || undefined, page }),
    placeholderData: keepPreviousData,
  })

  return (
    <div>
      <AdminHeader title="Orders" description="Search, filter and update customer orders." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" aria-hidden />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Order no., name, phone or email"
            aria-label="Search orders"
            className="field-input !py-2 pl-9 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['', ...STATUSES] as const).map((s) => (
            <button
              key={s || 'all'}
              type="button"
              onClick={() => { setParams(s ? { status: s } : {}); setPage(1) }}
              className={clsx(
                'rounded-full border px-3 py-1 text-xs font-medium',
                status === s ? 'border-forest-800 bg-forest-800 text-ivory' : 'border-line bg-white text-ink-700 hover:border-forest-700',
              )}
            >
              {s ? ORDER_STATUS_LABEL[s] : 'All'}
            </button>
          ))}
        </div>
      </div>
      {error && <ErrorNotice message={errorMessage(error)} />}
      <Card className={clsx('overflow-x-auto', isPlaceholderData && 'opacity-60')}>
        {isLoading ? (
          <Spinner />
        ) : (
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-line text-left text-xs text-ink-500">
              <tr>
                <th className="px-6 py-3 font-medium">Order</th>
                <th className="py-3 font-medium">Customer</th>
                <th className="py-3 font-medium">Status</th>
                <th className="py-3 font-medium">Payment</th>
                <th className="py-3 text-right font-medium">Items</th>
                <th className="px-6 py-3 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((o) => (
                <tr key={o.id} className="border-b border-line last:border-0 hover:bg-cream-100/50">
                  <td className="px-6 py-3">
                    <Link to={`/admin/orders/${o.id}`} className="font-medium text-forest-900 hover:underline">{o.order_number}</Link>
                    <p className="text-xs text-ink-500">{formatDate(o.created_at, true)}</p>
                  </td>
                  <td className="py-3">
                    <p>{o.customer_name}</p>
                    <p className="text-xs text-ink-500">{o.shipping_city}</p>
                  </td>
                  <td className="py-3"><StatusBadge status={o.order_status} /></td>
                  <td className="py-3 text-xs text-ink-700">{o.payment_method === 'cod' ? 'COD' : 'Online'} · {PAYMENT_STATUS_LABEL[o.payment_status]}</td>
                  <td className="py-3 text-right tabular-nums">{o.item_count}</td>
                  <td className="px-6 py-3 text-right font-medium tabular-nums">{formatPKR(o.total_amount)}</td>
                </tr>
              ))}
              {data?.items.length === 0 && (
                <tr><td colSpan={6} className="px-6 py-10 text-center text-ink-500">No orders found</td></tr>
              )}
            </tbody>
          </table>
        )}
        {data && <AdminPager page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
      </Card>
    </div>
  )
}

const ACTION_LABEL: Record<OrderStatus, string> = {
  pending: 'Mark pending',
  confirmed: 'Confirm order',
  processing: 'Start processing',
  shipped: 'Mark as shipped',
  delivered: 'Mark as delivered',
  cancelled: 'Cancel order',
}

export function OrderAdminDetailPage() {
  const { id = '' } = useParams()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data: order, isLoading, error } = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => fetchOrder(id) })
  useDocumentTitle(order ? `${order.order_number} · Admin` : 'Order · Admin')

  const mutation = useMutation({
    mutationFn: (status: OrderStatus) => updateOrderStatus(Number(id), status),
    onSuccess: (updated) => {
      queryClient.setQueryData(['admin', 'order', id], updated)
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'inventory'] })
      toast.success(`Order marked as ${ORDER_STATUS_LABEL[updated.order_status].toLowerCase()}`)
    },
    onError: (e) => toast.error(errorMessage(e)),
  })

  if (isLoading) return <Spinner />
  if (!order) return <ErrorNotice message={errorMessage(error)} />

  return (
    <div className="space-y-8">
      <div>
        <Link to="/admin/orders" className="text-sm text-ink-500 hover:text-forest-800">← All orders</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl sm:text-4xl">{order.order_number}</h1>
          <StatusBadge status={order.order_status} />
          <Badge tone={order.payment_status === 'paid' ? 'forest' : 'neutral'}>{PAYMENT_STATUS_LABEL[order.payment_status]}</Badge>
        </div>
      </div>

      <Card className="p-6">
        <OrderProgress status={order.order_status} />
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-5">
          {order.allowed_next_statuses.length === 0 ? (
            <p className="text-sm text-ink-500">This order is {order.order_status}; no further status changes are possible.</p>
          ) : (
            <>
              <p className="mr-2 text-sm text-ink-500">Update status:</p>
              {order.allowed_next_statuses.map((s) => (
                <Button
                  key={s}
                  size="sm"
                  variant={s === 'cancelled' ? 'danger' : 'primary'}
                  loading={mutation.isPending && mutation.variables === s}
                  disabled={mutation.isPending}
                  onClick={() => {
                    if (s === 'cancelled' && !window.confirm('Cancel this order? Stock will be returned to inventory.')) return
                    mutation.mutate(s)
                  }}
                >
                  {ACTION_LABEL[s]}
                </Button>
              ))}
            </>
          )}
        </div>
        <p className="mt-3 text-xs text-ink-400">
          Cancelling returns the items to stock. Marking a Cash on Delivery order as delivered records the payment as paid.
        </p>
      </Card>

      <OrderDetails order={order} />
    </div>
  )
}
