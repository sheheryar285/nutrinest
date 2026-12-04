/** Categories, inventory, customers and coupons admin pages. */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { History, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useSearchParams } from 'react-router'

import { AdminHeader, AdminPager, Card } from '@/admin/AdminLayout'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Drawer'
import { Badge, Checkbox, ErrorNotice, SelectField, Spinner, TextArea, TextField } from '@/components/ui/primitives'
import { useToast } from '@/context/ToastContext'
import { useDebounce, useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ApiError, errorMessage } from '@/lib/api'
import { formatDate, formatPhone, formatPKR } from '@/lib/format'
import * as admin from '@/services/admin'
import { fetchCategories } from '@/services/catalog'
import type { Category, Coupon, InventoryRow } from '@/types/api'

// ============================================================== categories

export function CategoriesAdminPage() {
  useDocumentTitle('Categories · Admin')
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data: categories, isLoading } = useQuery({ queryKey: ['catalog', 'categories'], queryFn: fetchCategories })
  const [editing, setEditing] = useState<{ id?: number; data: admin.CategoryInput } | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['catalog'] })
  const save = useMutation({
    mutationFn: () => admin.saveCategory({ ...editing!.data, slug: editing!.data.slug || null }, editing!.id),
    onSuccess: () => { invalidate(); setEditing(null); toast.success('Category saved') },
    onError: (e) => { if (e instanceof ApiError) setErrors(e.fieldErrors); toast.error(errorMessage(e)) },
  })
  const remove = useMutation({
    mutationFn: (id: number) => admin.deleteCategory(id),
    onSuccess: () => { invalidate(); toast.success('Category deleted') },
    onError: (e) => toast.error(errorMessage(e)),
  })

  const open = (c?: Category) => {
    setErrors({})
    setEditing(c
      ? { id: c.id, data: { name: c.name, local_name: c.local_name, slug: c.slug, description: c.description, image_url: c.image_url, sort_order: c.sort_order } }
      : { data: { name: '', local_name: '', slug: '', description: '', image_url: '', sort_order: (categories?.length ?? 0) } })
  }
  const set = (key: keyof admin.CategoryInput) => (e: { target: { value: string } }) =>
    setEditing((cur) => cur && { ...cur, data: { ...cur.data, [key]: key === 'sort_order' ? Number(e.target.value) : e.target.value } })

  return (
    <div>
      <AdminHeader title="Categories" description="Organise the catalogue. A category can only be deleted once it has no products." action={<Button onClick={() => open()} icon={<Plus className="size-4" />}>Add category</Button>} />
      <Card className="overflow-x-auto">
        {isLoading ? <Spinner /> : (
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-line text-left text-xs text-ink-500">
              <tr><th className="px-6 py-3 font-medium">Category</th><th className="py-3 font-medium">Slug</th><th className="py-3 text-right font-medium">Products</th><th className="py-3 text-right font-medium">Order</th><th className="px-6 py-3" /></tr>
            </thead>
            <tbody>
              {categories?.map((c) => (
                <tr key={c.id} className="border-b border-line last:border-0">
                  <td className="px-6 py-3">
                    <div className="flex items-center gap-3">
                      <div className="size-10 overflow-hidden rounded-xs bg-cream-100">{c.image_url && <img src={c.image_url} alt="" className="size-full object-cover" />}</div>
                      <div><p className="font-medium">{c.name}</p><p className="text-xs text-ink-500">{c.local_name}</p></div>
                    </div>
                  </td>
                  <td className="py-3 text-ink-500">{c.slug}</td>
                  <td className="py-3 text-right tabular-nums">{c.product_count}</td>
                  <td className="py-3 text-right tabular-nums">{c.sort_order}</td>
                  <td className="px-6 py-3 text-right whitespace-nowrap">
                    <button type="button" className="mr-4 text-forest-800 hover:underline" onClick={() => open(c)}>Edit</button>
                    <button type="button" className="text-ink-500 hover:text-danger-600" onClick={() => window.confirm(`Delete “${c.name}”?`) && remove.mutate(c.id)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Edit category' : 'New category'}>
        {editing && (
          <form onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate() }} className="grid gap-4 sm:grid-cols-2">
            <TextField label="Name" value={editing.data.name} onChange={set('name')} error={errors.name} />
            <TextField label="Local name" optional value={editing.data.local_name ?? ''} onChange={set('local_name')} placeholder="e.g. Badam" />
            <TextField label="Slug" optional value={editing.data.slug ?? ''} onChange={set('slug')} error={errors.slug} />
            <TextField label="Display order" type="number" value={editing.data.sort_order} onChange={set('sort_order')} />
            <TextField label="Image URL" optional value={editing.data.image_url ?? ''} onChange={set('image_url')} className="sm:col-span-2" />
            <TextArea label="Description" optional rows={3} value={editing.data.description ?? ''} onChange={set('description')} className="sm:col-span-2" />
            <div className="flex justify-end gap-3 sm:col-span-2">
              <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" loading={save.isPending}>Save</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}

// ============================================================== inventory

function AdjustStockModal({ row, onClose }: { row: InventoryRow; onClose: () => void }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<'restock' | 'adjustment'>('restock')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const { data: history } = useQuery({ queryKey: ['admin', 'movements', row.variant_id], queryFn: () => admin.fetchMovements(row.variant_id) })

  const change = mode === 'restock' ? Math.abs(Number(amount)) : Number(amount)
  const mutation = useMutation({
    mutationFn: () => admin.adjustStock(row.variant_id, { quantity_change: change, reason: mode, note: note || undefined }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['admin'] })
      queryClient.invalidateQueries({ queryKey: ['catalog'] })
      toast.success(`Stock for ${row.product_name} (${row.weight_label}) is now ${updated.stock_quantity}`)
      onClose()
    },
    onError: (e) => toast.error(errorMessage(e)),
  })

  return (
    <Modal open onClose={onClose} title={`${row.product_name} · ${row.weight_label}`}>
      <p className="text-sm text-ink-500">Current stock: <strong className="text-ink-900 tabular-nums">{row.stock_quantity}</strong> · SKU {row.sku}</p>
      <form onSubmit={(e) => { e.preventDefault(); mutation.mutate() }} className="mt-5 space-y-4">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Type of change">
          {(['restock', 'adjustment'] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
              className={clsx('rounded-sm border px-3 py-2 text-sm', mode === m ? 'border-forest-800 bg-forest-50 font-medium' : 'border-line bg-white')}>
              {m === 'restock' ? 'Receive stock (+)' : 'Correction (±)'}
            </button>
          ))}
        </div>
        <TextField label={mode === 'restock' ? 'Units received' : 'Change (use − to remove, e.g. -3)'} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d-]/g, ''))} />
        <TextField label="Note" optional value={note} onChange={(e) => setNote(e.target.value)} placeholder={mode === 'restock' ? 'e.g. Supplier delivery #123' : 'e.g. Damaged in storage'} />
        {Number.isFinite(change) && change !== 0 && (
          <p className="text-sm text-ink-700">New stock will be <strong className="tabular-nums">{row.stock_quantity + change}</strong></p>
        )}
        <Button type="submit" loading={mutation.isPending} disabled={!change || row.stock_quantity + change < 0}>Save stock change</Button>
      </form>
      <div className="mt-7 border-t border-line pt-5">
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold"><History className="size-4" /> Recent movements</p>
        <ul className="max-h-52 space-y-1.5 overflow-y-auto text-xs">
          {history?.map((m) => (
            <li key={m.id} className="flex justify-between gap-3 text-ink-700">
              <span>{formatDate(m.created_at, true)} · <span className="capitalize">{m.reason}</span>{m.note ? ` · ${m.note}` : ''}</span>
              <span className={clsx('tabular-nums font-medium', m.quantity_change > 0 ? 'text-forest-700' : 'text-danger-600')}>
                {m.quantity_change > 0 ? '+' : ''}{m.quantity_change} → {m.stock_after}
              </span>
            </li>
          ))}
          {history?.length === 0 && <li className="text-ink-500">No movements recorded.</li>}
        </ul>
      </div>
    </Modal>
  )
}

export function InventoryAdminPage() {
  useDocumentTitle('Inventory · Admin')
  const [params, setParams] = useSearchParams()
  const lowStock = params.get('low_stock') === 'true'
  const [search, setSearch] = useState('')
  const q = useDebounce(search)
  const [page, setPage] = useState(1)
  const [adjusting, setAdjusting] = useState<InventoryRow | null>(null)
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'inventory', q, lowStock, page],
    queryFn: () => admin.fetchInventory({ q: q || undefined, low_stock: lowStock || undefined, page }),
    placeholderData: keepPreviousData,
  })

  return (
    <div>
      <AdminHeader title="Inventory" description="Stock per package size. Every change is recorded in the inventory ledger." />
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <div className="relative w-full max-w-xs">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" aria-hidden />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} placeholder="Search product or SKU" aria-label="Search inventory" className="field-input !py-2 pl-9 text-sm" />
        </div>
        <Checkbox label="Low stock only (≤ 10)" checked={lowStock} onChange={(e) => { setParams(e.target.checked ? { low_stock: 'true' } : {}); setPage(1) }} />
      </div>
      {error && <ErrorNotice message={errorMessage(error)} />}
      <Card className="overflow-x-auto">
        {isLoading ? <Spinner /> : (
          <table className="w-full min-w-[680px] text-sm">
            <thead className="border-b border-line text-left text-xs text-ink-500">
              <tr><th className="px-6 py-3 font-medium">Product</th><th className="py-3 font-medium">Size</th><th className="py-3 font-medium">SKU</th><th className="py-3 text-right font-medium">Price</th><th className="py-3 text-right font-medium">Stock</th><th className="px-6 py-3" /></tr>
            </thead>
            <tbody>
              {data?.items.map((row) => (
                <tr key={row.variant_id} className={clsx('border-b border-line last:border-0', (!row.is_active || !row.product_is_active) && 'text-ink-400')}>
                  <td className="px-6 py-3">
                    {row.product_name}
                    {(!row.is_active || !row.product_is_active) && <Badge tone="muted" className="ml-2">Inactive</Badge>}
                  </td>
                  <td className="py-3">{row.weight_label}</td>
                  <td className="py-3 text-xs text-ink-500">{row.sku}</td>
                  <td className="py-3 text-right tabular-nums">{formatPKR(row.price)}</td>
                  <td className="py-3 text-right">
                    <span className={clsx('inline-block min-w-10 rounded-xs px-2 py-0.5 text-center font-semibold tabular-nums',
                      row.stock_quantity === 0 ? 'bg-danger-50 text-danger-600' : row.stock_quantity <= 10 ? 'bg-gold-100 text-gold-700' : 'text-ink-900')}>
                      {row.stock_quantity}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-right">
                    <button type="button" className="text-forest-800 hover:underline" onClick={() => setAdjusting(row)}>Update stock</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {data && <AdminPager page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
      </Card>
      {adjusting && <AdjustStockModal row={adjusting} onClose={() => setAdjusting(null)} />}
    </div>
  )
}

// ============================================================== customers

export function CustomersAdminPage() {
  useDocumentTitle('Customers · Admin')
  const toast = useToast()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const q = useDebounce(search)
  const [page, setPage] = useState(1)
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'customers', q, page],
    queryFn: () => admin.fetchCustomers({ q: q || undefined, page }),
    placeholderData: keepPreviousData,
  })
  const toggle = useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) => admin.setCustomerActive(id, active),
    onSuccess: (c) => { queryClient.invalidateQueries({ queryKey: ['admin', 'customers'] }); toast.success(`${c.full_name} ${c.is_active ? 'enabled' : 'disabled'}`) },
    onError: (e) => toast.error(errorMessage(e)),
  })

  return (
    <div>
      <AdminHeader title="Customers" description="Registered customer accounts and their order totals (excluding cancelled orders)." />
      <div className="relative mb-4 max-w-xs">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" aria-hidden />
        <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} placeholder="Name, email or phone" aria-label="Search customers" className="field-input !py-2 pl-9 text-sm" />
      </div>
      <Card className="overflow-x-auto">
        {isLoading ? <Spinner /> : (
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-line text-left text-xs text-ink-500">
              <tr><th className="px-6 py-3 font-medium">Customer</th><th className="py-3 font-medium">Phone</th><th className="py-3 font-medium">Joined</th><th className="py-3 text-right font-medium">Orders</th><th className="py-3 text-right font-medium">Total spent</th><th className="px-6 py-3 font-medium">Account</th></tr>
            </thead>
            <tbody>
              {data?.items.map((c) => (
                <tr key={c.id} className="border-b border-line last:border-0">
                  <td className="px-6 py-3"><p className="font-medium">{c.full_name}</p><p className="text-xs text-ink-500">{c.email}</p></td>
                  <td className="py-3 text-ink-700">{formatPhone(c.phone) || '—'}</td>
                  <td className="py-3 text-ink-700">{formatDate(c.created_at)}</td>
                  <td className="py-3 text-right tabular-nums">{c.order_count}</td>
                  <td className="py-3 text-right font-medium tabular-nums">{formatPKR(c.total_spent)}</td>
                  <td className="px-6 py-3">
                    <button type="button" onClick={() => toggle.mutate({ id: c.id, active: !c.is_active })} className="flex items-center gap-2">
                      {c.is_active ? <Badge tone="forest">Active</Badge> : <Badge tone="danger">Disabled</Badge>}
                      <span className="text-xs text-ink-500 hover:text-forest-800">{c.is_active ? 'Disable' : 'Enable'}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {data && <AdminPager page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
      </Card>
    </div>
  )
}

// ============================================================== coupons

const EMPTY_COUPON: admin.CouponInput = { code: '', description: '', discount_type: 'percent', value: '', min_order_amount: '0', max_discount_amount: '', usage_limit: null, expires_at: '', is_active: true }

export function CouponsAdminPage() {
  useDocumentTitle('Coupons · Admin')
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data: coupons, isLoading } = useQuery({ queryKey: ['admin', 'coupons'], queryFn: admin.fetchCoupons })
  const [editing, setEditing] = useState<{ id?: number; data: admin.CouponInput } | null>(null)

  const save = useMutation({
    mutationFn: () => {
      const d = editing!.data
      return admin.saveCoupon({
        ...d,
        max_discount_amount: d.max_discount_amount || null,
        expires_at: d.expires_at ? new Date(d.expires_at).toISOString() : null,
        usage_limit: d.usage_limit || null,
      }, editing!.id)
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] }); setEditing(null); toast.success('Coupon saved') },
    onError: (e) => toast.error(errorMessage(e)),
  })
  const remove = useMutation({
    mutationFn: (id: number) => admin.deleteCoupon(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] }),
  })

  const open = (c?: Coupon) => setEditing(c
    ? { id: c.id, data: { code: c.code, description: c.description, discount_type: c.discount_type, value: c.value, min_order_amount: c.min_order_amount, max_discount_amount: c.max_discount_amount ?? '', usage_limit: c.usage_limit, expires_at: c.expires_at ? c.expires_at.slice(0, 10) : '', is_active: c.is_active } }
    : { data: EMPTY_COUPON })
  const set = (key: keyof admin.CouponInput) => (e: { target: { value: string } }) =>
    setEditing((cur) => cur && { ...cur, data: { ...cur.data, [key]: key === 'usage_limit' ? (e.target.value ? Number(e.target.value) : null) : e.target.value } })

  return (
    <div>
      <AdminHeader title="Coupons" description="Discount codes customers can apply at checkout. Discounts are always calculated by the server." action={<Button onClick={() => open()} icon={<Plus className="size-4" />}>New coupon</Button>} />
      <Card className="overflow-x-auto">
        {isLoading ? <Spinner /> : (
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-line text-left text-xs text-ink-500">
              <tr><th className="px-6 py-3 font-medium">Code</th><th className="py-3 font-medium">Discount</th><th className="py-3 font-medium">Min. order</th><th className="py-3 text-right font-medium">Used</th><th className="py-3 font-medium">Expires</th><th className="py-3 font-medium">Status</th><th className="px-6 py-3" /></tr>
            </thead>
            <tbody>
              {coupons?.map((c) => (
                <tr key={c.id} className="border-b border-line last:border-0">
                  <td className="px-6 py-3"><p className="font-semibold tracking-wide">{c.code}</p><p className="text-xs text-ink-500">{c.description}</p></td>
                  <td className="py-3">{c.discount_type === 'percent' ? `${Number(c.value)}%` : formatPKR(c.value)}{c.max_discount_amount && <span className="text-xs text-ink-500"> (max {formatPKR(c.max_discount_amount)})</span>}</td>
                  <td className="py-3 tabular-nums">{formatPKR(c.min_order_amount)}</td>
                  <td className="py-3 text-right tabular-nums">{c.times_used}{c.usage_limit ? ` / ${c.usage_limit}` : ''}</td>
                  <td className="py-3 text-ink-700">{c.expires_at ? formatDate(c.expires_at) : 'Never'}</td>
                  <td className="py-3">{c.is_active ? <Badge tone="forest">Active</Badge> : <Badge tone="muted">Off</Badge>}</td>
                  <td className="px-6 py-3 text-right whitespace-nowrap">
                    <button type="button" className="mr-4 text-forest-800 hover:underline" onClick={() => open(c)}>Edit</button>
                    <button type="button" className="text-ink-500 hover:text-danger-600" onClick={() => window.confirm(`Delete coupon ${c.code}?`) && remove.mutate(c.id)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Edit coupon' : 'New coupon'}>
        {editing && (
          <form onSubmit={(e) => { e.preventDefault(); save.mutate() }} className="grid gap-4 sm:grid-cols-2">
            <TextField label="Code" value={editing.data.code} onChange={(e) => set('code')({ target: { value: e.target.value.toUpperCase() } })} />
            <SelectField label="Type" value={editing.data.discount_type} onChange={set('discount_type')}>
              <option value="percent">Percentage</option>
              <option value="fixed">Fixed amount (Rs)</option>
            </SelectField>
            <TextField label={editing.data.discount_type === 'percent' ? 'Percent off' : 'Amount off (Rs)'} inputMode="decimal" value={editing.data.value} onChange={set('value')} />
            <TextField label="Max discount (Rs)" optional inputMode="decimal" value={editing.data.max_discount_amount ?? ''} onChange={set('max_discount_amount')} />
            <TextField label="Minimum order (Rs)" inputMode="decimal" value={editing.data.min_order_amount} onChange={set('min_order_amount')} />
            <TextField label="Usage limit" optional type="number" value={editing.data.usage_limit ?? ''} onChange={set('usage_limit')} />
            <TextField label="Expires on" optional type="date" value={editing.data.expires_at ?? ''} onChange={set('expires_at')} />
            <TextField label="Description" optional value={editing.data.description ?? ''} onChange={set('description')} />
            <Checkbox label="Active" checked={editing.data.is_active} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, is_active: e.target.checked } })} className="sm:col-span-2" />
            <div className="flex justify-end gap-3 sm:col-span-2">
              <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" loading={save.isPending}>Save coupon</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
