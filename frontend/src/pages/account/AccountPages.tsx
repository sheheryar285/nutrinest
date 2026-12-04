import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { ChevronRight, MapPin, Package, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, NavLink, Outlet, useParams } from 'react-router'

import { OrderDetails, OrderProgress, StatusBadge } from '@/components/order/OrderDetails'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Drawer'
import { Badge, Checkbox, EmptyState, ErrorNotice, Spinner, TextArea, TextField } from '@/components/ui/primitives'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ApiError, errorMessage } from '@/lib/api'
import { formatDate, formatPhone, formatPKR } from '@/lib/format'
import * as shop from '@/services/shop'
import type { Address } from '@/types/api'

export function AccountLayout() {
  const { user } = useAuth()
  const link = ({ isActive }: { isActive: boolean }) =>
    clsx(
      'block rounded-xs px-3 py-2.5 text-sm whitespace-nowrap',
      isActive ? 'bg-forest-50 font-semibold text-forest-900' : 'text-ink-700 hover:bg-cream-100',
    )
  return (
    <div className="container-page py-12 sm:py-16">
      <p className="eyebrow">My account</p>
      <h1 className="mt-2 text-4xl sm:text-5xl">Salaam, {user?.full_name.split(' ')[0]}</h1>
      <div className="mt-10 grid gap-10 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Account" className="flex gap-1 overflow-x-auto lg:flex-col">
          <NavLink to="/account" end className={link}>Profile</NavLink>
          <NavLink to="/account/orders" className={link}>Orders</NavLink>
          <NavLink to="/account/addresses" className={link}>Addresses</NavLink>
        </nav>
        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  )
}

export function ProfilePage() {
  useDocumentTitle('My profile')
  const { user, setUser } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(user?.full_name ?? '')
  const [phone, setPhone] = useState(formatPhone(user?.phone))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pw, setPw] = useState({ current: '', next: '' })
  const [pwError, setPwError] = useState<string>()

  const profile = useMutation({
    mutationFn: () => shop.updateProfile({ full_name: name, phone: phone.trim() || null }),
    onSuccess: (updated) => {
      setUser(updated)
      setErrors({})
      toast.success('Profile updated')
    },
    onError: (error) => {
      if (error instanceof ApiError) setErrors(error.fieldErrors)
      toast.error(errorMessage(error))
    },
  })

  const password = useMutation({
    mutationFn: () => shop.changePassword(pw.current, pw.next),
    onSuccess: () => {
      setPw({ current: '', next: '' })
      setPwError(undefined)
      toast.success('Password changed')
    },
    onError: (error) => setPwError(errorMessage(error)),
  })

  return (
    <div className="grid gap-10 xl:grid-cols-2">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          profile.mutate()
        }}
        className="space-y-5 rounded-xs border border-line bg-white p-7"
      >
        <h2 className="text-2xl">Personal details</h2>
        <TextField label="Full name" value={name} onChange={(e) => setName(e.target.value)} error={errors.full_name} />
        <TextField label="Email" value={user?.email ?? ''} disabled hint="Contact support to change your email." />
        <TextField label="Mobile number" optional value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} />
        <Button type="submit" loading={profile.isPending}>Save changes</Button>
      </form>
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          password.mutate()
        }}
        className="space-y-5 rounded-xs border border-line bg-white p-7"
      >
        <h2 className="text-2xl">Change password</h2>
        <TextField label="Current password" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
        <TextField label="New password" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} hint="At least 8 characters, with a letter and a number." error={pwError} />
        <Button type="submit" variant="outline" loading={password.isPending} disabled={!pw.current || !pw.next}>
          Update password
        </Button>
      </form>
    </div>
  )
}

export function OrdersPage() {
  useDocumentTitle('My orders')
  const [page, setPage] = useState(1)
  const { data, isLoading, error } = useQuery({ queryKey: ['orders', 'mine', page], queryFn: () => shop.fetchMyOrders(page) })

  if (isLoading) return <Spinner />
  if (error) return <ErrorNotice message={errorMessage(error)} />
  if (!data?.items.length) {
    return (
      <EmptyState icon={<Package className="size-10" strokeWidth={1.2} />} title="No orders yet" action={<ButtonLink to="/shop">Start shopping</ButtonLink>}>
        When you place an order, you'll be able to track it here.
      </EmptyState>
    )
  }
  return (
    <div>
      <ul className="divide-y divide-line border-y border-line">
        {data.items.map((order) => (
          <li key={order.id}>
            <Link to={`/account/orders/${order.order_number}`} className="group flex flex-wrap items-center gap-x-6 gap-y-2 py-5 hover:bg-cream-100/50 sm:px-3">
              <div className="min-w-40">
                <p className="font-medium text-forest-900">{order.order_number}</p>
                <p className="text-sm text-ink-500">{formatDate(order.created_at)}</p>
              </div>
              <StatusBadge status={order.order_status} />
              <p className="text-sm text-ink-500">{order.item_count} {order.item_count === 1 ? 'item' : 'items'}</p>
              <p className="ml-auto font-semibold tabular-nums">{formatPKR(order.total_amount)}</p>
              <ChevronRight className="size-4 text-ink-400 group-hover:text-forest-800" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      {data.pages > 1 && (
        <div className="mt-6 flex justify-between">
          <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Newer</Button>
          <Button variant="ghost" size="sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Older</Button>
        </div>
      )}
    </div>
  )
}

export function OrderDetailPage() {
  const { orderNumber = '' } = useParams()
  useDocumentTitle(`Order ${orderNumber}`)
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data: order, isLoading, error } = useQuery({ queryKey: ['orders', orderNumber], queryFn: () => shop.fetchOrder(orderNumber) })
  const cancel = useMutation({
    mutationFn: () => shop.cancelOrder(order!.id),
    onSuccess: (updated) => {
      queryClient.setQueryData(['orders', orderNumber], updated)
      queryClient.invalidateQueries({ queryKey: ['orders', 'mine'] })
      queryClient.invalidateQueries({ queryKey: ['catalog'] })
      toast.success('Your order has been cancelled')
    },
    onError: (e) => toast.error(errorMessage(e)),
  })

  if (isLoading) return <Spinner />
  if (!order) return <ErrorNotice message={errorMessage(error)} />

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/account/orders" className="text-sm text-ink-500 hover:text-forest-800">← All orders</Link>
          <h2 className="mt-2 text-3xl">Order {order.order_number}</h2>
          <p className="text-sm text-ink-500">Placed {formatDate(order.created_at, true)}</p>
        </div>
        {order.can_cancel && (
          <Button
            variant="danger"
            loading={cancel.isPending}
            onClick={() => window.confirm('Cancel this order? This cannot be undone.') && cancel.mutate()}
          >
            Cancel order
          </Button>
        )}
      </div>
      <OrderProgress status={order.order_status} />
      <OrderDetails order={order} />
    </div>
  )
}

const EMPTY_ADDRESS: shop.AddressInput = { label: 'Home', full_name: '', phone: '', address: '', city: '', postal_code: '', is_default: false }

export function AddressesPage() {
  useDocumentTitle('My addresses')
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data: addresses, isLoading } = useQuery({ queryKey: ['addresses'], queryFn: shop.fetchAddresses })
  const [editing, setEditing] = useState<{ id?: number; data: shop.AddressInput } | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const save = useMutation({
    mutationFn: () => shop.saveAddress({ ...editing!.data, postal_code: editing!.data.postal_code || null }, editing!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['addresses'] })
      setEditing(null)
      toast.success('Address saved')
    },
    onError: (error) => {
      if (error instanceof ApiError) setErrors(error.fieldErrors)
      toast.error(errorMessage(error))
    },
  })
  const remove = useMutation({
    mutationFn: (id: number) => shop.deleteAddress(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['addresses'] }),
  })

  const open = (address?: Address) => {
    setErrors({})
    setEditing(address ? { id: address.id, data: { ...address, phone: formatPhone(address.phone) } } : { data: EMPTY_ADDRESS })
  }
  const set = (key: keyof shop.AddressInput) => (e: { target: { value: string } }) =>
    setEditing((cur) => cur && { ...cur, data: { ...cur.data, [key]: e.target.value } })

  if (isLoading) return <Spinner />
  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-2xl">Saved addresses</h2>
        <Button size="sm" onClick={() => open()}>Add address</Button>
      </div>
      {!addresses?.length ? (
        <EmptyState icon={<MapPin className="size-10" strokeWidth={1.2} />} title="No saved addresses">
          Addresses you save at checkout will appear here.
        </EmptyState>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {addresses.map((a) => (
            <div key={a.id} className="rounded-xs border border-line bg-white p-5 text-sm">
              <div className="flex items-center gap-2">
                <p className="font-semibold text-forest-900">{a.label}</p>
                {a.is_default && <Badge tone="forest">Default</Badge>}
              </div>
              <p className="mt-2">{a.full_name}</p>
              <p className="text-ink-700">{a.address}</p>
              <p className="text-ink-700">{a.city} {a.postal_code}</p>
              <p className="mt-1 text-ink-500">{formatPhone(a.phone)}</p>
              <div className="mt-4 flex gap-4">
                <button type="button" onClick={() => open(a)} className="flex items-center gap-1 text-forest-800 hover:underline">
                  <Pencil className="size-3.5" /> Edit
                </button>
                <button type="button" onClick={() => remove.mutate(a.id)} className="flex items-center gap-1 text-ink-500 hover:text-danger-600">
                  <Trash2 className="size-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Edit address' : 'New address'}>
        {editing && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              save.mutate()
            }}
            className="grid gap-4 sm:grid-cols-2"
          >
            <TextField label="Label" value={editing.data.label} onChange={set('label')} error={errors.label} />
            <TextField label="Full name" value={editing.data.full_name} onChange={set('full_name')} error={errors.full_name} />
            <TextField label="Mobile number" value={editing.data.phone} onChange={set('phone')} error={errors.phone} className="sm:col-span-2" />
            <TextArea label="Street address" rows={2} value={editing.data.address} onChange={set('address')} error={errors.address} className="sm:col-span-2" />
            <TextField label="City" value={editing.data.city} onChange={set('city')} error={errors.city} />
            <TextField label="Postal code" optional value={editing.data.postal_code ?? ''} onChange={set('postal_code')} error={errors.postal_code} />
            <Checkbox
              label="Use as my default address"
              checked={editing.data.is_default}
              onChange={(e) => setEditing({ ...editing, data: { ...editing.data, is_default: e.target.checked } })}
              className="sm:col-span-2"
            />
            <div className="flex justify-end gap-3 sm:col-span-2">
              <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" loading={save.isPending}>Save address</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
