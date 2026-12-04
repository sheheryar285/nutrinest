import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { ImagePlus, Plus, Search, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { AdminHeader, AdminPager, Card } from '@/admin/AdminLayout'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Badge, Checkbox, ErrorNotice, SelectField, Spinner, TextArea, TextField } from '@/components/ui/primitives'
import { useToast } from '@/context/ToastContext'
import { useDebounce, useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ApiError, errorMessage } from '@/lib/api'
import { formatPKR } from '@/lib/format'
import { deactivateProduct, fetchAdminProducts, saveProduct, uploadImage } from '@/services/admin'
import { fetchCategories, fetchProduct } from '@/services/catalog'
import type { ProductInput } from '@/types/api'

export function ProductsAdminPage() {
  useDocumentTitle('Products · Admin')
  const toast = useToast()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const q = useDebounce(search)
  const [page, setPage] = useState(1)
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'products', q, page],
    queryFn: () => fetchAdminProducts({ q: q || undefined, page }),
    placeholderData: keepPreviousData,
  })

  const deactivate = useMutation({
    mutationFn: (id: number) => deactivateProduct(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] })
      queryClient.invalidateQueries({ queryKey: ['catalog'] })
      toast.success('Product deactivated. It is hidden from the shop but kept for order history.')
    },
    onError: (e) => toast.error(errorMessage(e)),
  })

  return (
    <div>
      <AdminHeader
        title="Products"
        description="Add, edit and deactivate products and their package sizes."
        action={<ButtonLink to="/admin/products/new"><Plus className="size-4" /> Add product</ButtonLink>}
      />
      <div className="relative mb-4 max-w-xs">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" aria-hidden />
        <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} placeholder="Search products" aria-label="Search products" className="field-input !py-2 pl-9 text-sm" />
      </div>
      {error && <ErrorNotice message={errorMessage(error)} />}
      <Card className="overflow-x-auto">
        {isLoading ? <Spinner /> : (
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line text-left text-xs text-ink-500">
              <tr>
                <th className="px-6 py-3 font-medium">Product</th>
                <th className="py-3 font-medium">Category</th>
                <th className="py-3 font-medium">Sizes &amp; prices</th>
                <th className="py-3 text-right font-medium">Stock</th>
                <th className="py-3 font-medium">Status</th>
                <th className="px-6 py-3" />
              </tr>
            </thead>
            <tbody>
              {data?.items.map((p) => {
                const stock = p.variants.filter((v) => v.is_active).reduce((s, v) => s + v.stock_quantity, 0)
                return (
                  <tr key={p.id} className="border-b border-line last:border-0">
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <div className="size-11 shrink-0 overflow-hidden rounded-xs bg-cream-100">
                          {p.image_url && <img src={p.image_url} alt="" className="size-full object-cover" />}
                        </div>
                        <div>
                          <Link to={`/admin/products/${p.id}`} className="font-medium text-forest-900 hover:underline">{p.name}</Link>
                          <div className="mt-0.5 flex gap-1">
                            {p.is_featured && <Badge tone="gold">Featured</Badge>}
                            {p.is_bestseller && <Badge tone="forest">Bestseller</Badge>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 text-ink-700">{p.category.name}</td>
                    <td className="py-3 text-xs text-ink-700">
                      {p.variants.filter((v) => v.is_active).map((v) => `${v.weight_label} ${formatPKR(v.price)}`).join(' · ')}
                    </td>
                    <td className={clsx('py-3 text-right tabular-nums', stock === 0 && 'font-semibold text-danger-600')}>{stock}</td>
                    <td className="py-3">{p.is_active ? <Badge tone="forest">Active</Badge> : <Badge tone="muted">Inactive</Badge>}</td>
                    <td className="px-6 py-3 text-right whitespace-nowrap">
                      <Link to={`/admin/products/${p.id}`} className="mr-4 text-forest-800 hover:underline">Edit</Link>
                      {p.is_active && (
                        <button
                          type="button"
                          className="text-ink-500 hover:text-danger-600"
                          onClick={() => window.confirm(`Deactivate “${p.name}”? It will be hidden from the shop.`) && deactivate.mutate(p.id)}
                        >
                          Deactivate
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
        {data && <AdminPager page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
      </Card>
    </div>
  )
}

type VariantRow = ProductInput['variants'][number] & { key: string }
const newVariant = (grams = 250): VariantRow => ({
  key: crypto.randomUUID(), weight_grams: grams, price: '', compare_at_price: '', stock_quantity: 0, sku: '', is_active: true,
})

const EMPTY_FORM = {
  category_id: 0, name: '', slug: '', short_description: '', description: '', image_url: '', gallery: [] as string[],
  origin: '', ingredients: '', shelf_life: '', storage: '', is_featured: false, is_bestseller: false, is_active: true,
}

function ImageInput({ value, onChange, label }: { value: string; onChange: (url: string) => void; label: string }) {
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const upload = async (file: File) => {
    setBusy(true)
    try {
      onChange(await uploadImage(file))
      toast.success('Image uploaded')
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex items-end gap-3">
      <div className="size-20 shrink-0 overflow-hidden rounded-xs border border-line bg-cream-100">
        {value && <img src={value} alt="" className="size-full object-cover" />}
      </div>
      <TextField label={label} value={value} onChange={(e) => onChange(e.target.value)} placeholder="/images/products/… or uploaded URL" className="flex-1" />
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      <Button variant="secondary" onClick={() => fileRef.current?.click()} loading={busy} icon={<ImagePlus className="size-4" />}>
        Upload
      </Button>
    </div>
  )
}

export function ProductFormPage() {
  const { id } = useParams()
  const isNew = !id || id === 'new'
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  useDocumentTitle(isNew ? 'New product · Admin' : 'Edit product · Admin')

  const { data: categories = [] } = useQuery({ queryKey: ['catalog', 'categories'], queryFn: fetchCategories })
  const { data: product, isLoading } = useQuery({ queryKey: ['admin', 'product', id], queryFn: () => fetchProduct(id!), enabled: !isNew })

  const [form, setForm] = useState(EMPTY_FORM)
  const [variants, setVariants] = useState<VariantRow[]>([newVariant(250), newVariant(500), newVariant(1000)])
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!product) return
    setForm({
      category_id: product.category.id, name: product.name, slug: product.slug,
      short_description: product.short_description ?? '', description: product.description ?? '',
      image_url: product.image_url ?? '', gallery: product.images.map((i) => i.url),
      origin: product.origin ?? '', ingredients: product.ingredients ?? '', shelf_life: product.shelf_life ?? '',
      storage: product.storage ?? '', is_featured: product.is_featured, is_bestseller: product.is_bestseller, is_active: product.is_active,
    })
    setVariants(product.variants.map((v) => ({
      key: String(v.id), id: v.id, weight_grams: v.weight_grams, weight_label: v.weight_label, price: v.price,
      compare_at_price: v.compare_at_price ?? '', stock_quantity: v.stock_quantity, sku: v.sku, is_active: v.is_active,
    })))
  }, [product])

  useEffect(() => {
    if (isNew && !form.category_id && categories[0]) setForm((f) => ({ ...f, category_id: categories[0].id }))
  }, [isNew, categories, form.category_id])

  const save = useMutation({
    mutationFn: () => {
      const payload: ProductInput = {
        ...form,
        slug: form.slug || null,
        gallery: form.gallery.filter(Boolean),
        variants: variants.map(({ key: _key, ...v }) => ({
          ...v,
          price: String(v.price),
          compare_at_price: v.compare_at_price ? String(v.compare_at_price) : null,
          sku: v.sku || null,
          weight_label: v.id ? v.weight_label : null,
        })),
      }
      return saveProduct(payload, isNew ? undefined : Number(id))
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin'] })
      queryClient.invalidateQueries({ queryKey: ['catalog'] })
      toast.success(isNew ? 'Product created' : 'Product saved')
      navigate(isNew ? `/admin/products/${saved.id}` : '/admin/products', { replace: isNew })
    },
    onError: (e) => {
      if (e instanceof ApiError) setErrors(e.fieldErrors)
      toast.error(errorMessage(e))
    },
  })

  if (!isNew && isLoading) return <Spinner />

  const set = (key: keyof typeof EMPTY_FORM) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const setVariant = (key: string, patch: Partial<VariantRow>) => setVariants((all) => all.map((v) => (v.key === key ? { ...v, ...patch } : v)))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const problems: Record<string, string> = {}
    if (!form.name.trim()) problems.name = 'Name is required'
    if (!form.category_id) problems.category_id = 'Choose a category'
    if (variants.length === 0) problems.variants = 'Add at least one package size'
    variants.forEach((v, i) => {
      if (!(Number(v.price) > 0)) problems[`variants.${i}.price`] = 'Enter a price above 0'
      if (v.compare_at_price && Number(v.compare_at_price) <= Number(v.price)) problems[`variants.${i}.compare_at_price`] = 'Must be higher than the price'
    })
    setErrors(problems)
    if (Object.keys(problems).length) return toast.error('Please fix the highlighted fields')
    save.mutate()
  }

  return (
    <form onSubmit={submit} noValidate>
      <Link to="/admin/products" className="text-sm text-ink-500 hover:text-forest-800">← All products</Link>
      <AdminHeader
        title={isNew ? 'New product' : form.name || 'Edit product'}
        action={
          <div className="flex gap-3">
            {!isNew && product && <ButtonLink to={`/product/${product.slug}`} variant="ghost">View in shop</ButtonLink>}
            <Button type="submit" loading={save.isPending}>{isNew ? 'Create product' : 'Save changes'}</Button>
          </div>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card title="Details" className="space-y-0">
            <div className="grid gap-5 p-6 sm:grid-cols-2">
              <TextField label="Name" value={form.name} onChange={set('name')} error={errors.name} className="sm:col-span-2" />
              <SelectField label="Category" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: Number(e.target.value) })} error={errors.category_id}>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </SelectField>
              <TextField label="URL slug" optional value={form.slug} onChange={set('slug')} error={errors.slug} hint="Generated from the name if left empty." />
              <TextField label="Short description" value={form.short_description} onChange={set('short_description')} className="sm:col-span-2" maxLength={300} />
              <TextArea label="Full description" rows={5} value={form.description} onChange={set('description')} className="sm:col-span-2" />
            </div>
          </Card>

          <Card title="Package sizes & pricing" action={<Button size="sm" variant="secondary" onClick={() => setVariants([...variants, newVariant(0)])} icon={<Plus className="size-4" />}>Add size</Button>}>
            <div className="overflow-x-auto p-6">
              {errors.variants && <p className="field-error mb-3">{errors.variants}</p>}
              <table className="w-full min-w-[620px] text-sm">
                <thead className="text-left text-xs text-ink-500">
                  <tr>
                    <th className="pb-2 font-medium">Weight (g)</th>
                    <th className="pb-2 font-medium">Price (Rs)</th>
                    <th className="pb-2 font-medium">Compare-at (Rs)</th>
                    <th className="pb-2 font-medium">Stock</th>
                    <th className="pb-2 font-medium">SKU</th>
                    <th className="pb-2 font-medium">Active</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {variants.map((v, i) => (
                    <tr key={v.key} className="align-top">
                      <td className="py-1.5 pr-2"><input aria-label="Weight in grams" type="number" min={1} value={v.weight_grams || ''} onChange={(e) => setVariant(v.key, { weight_grams: Number(e.target.value) })} className="field-input !py-2 text-sm" /></td>
                      <td className="py-1.5 pr-2">
                        <input aria-label="Price" inputMode="decimal" value={v.price} onChange={(e) => setVariant(v.key, { price: e.target.value })} aria-invalid={Boolean(errors[`variants.${i}.price`]) || undefined} className="field-input !py-2 text-sm" />
                        {errors[`variants.${i}.price`] && <p className="field-error text-xs">{errors[`variants.${i}.price`]}</p>}
                      </td>
                      <td className="py-1.5 pr-2">
                        <input aria-label="Compare-at price" inputMode="decimal" value={v.compare_at_price ?? ''} onChange={(e) => setVariant(v.key, { compare_at_price: e.target.value })} aria-invalid={Boolean(errors[`variants.${i}.compare_at_price`]) || undefined} className="field-input !py-2 text-sm" placeholder="optional" />
                        {errors[`variants.${i}.compare_at_price`] && <p className="field-error text-xs">{errors[`variants.${i}.compare_at_price`]}</p>}
                      </td>
                      <td className="py-1.5 pr-2"><input aria-label="Stock quantity" type="number" min={0} value={v.stock_quantity} onChange={(e) => setVariant(v.key, { stock_quantity: Math.max(0, Number(e.target.value)) })} className="field-input !py-2 text-sm" /></td>
                      <td className="py-1.5 pr-2"><input aria-label="SKU" value={v.sku ?? ''} onChange={(e) => setVariant(v.key, { sku: e.target.value })} className="field-input !py-2 text-sm" placeholder="auto" /></td>
                      <td className="py-3.5 pr-2 text-center"><input aria-label="Variant active" type="checkbox" checked={v.is_active} onChange={(e) => setVariant(v.key, { is_active: e.target.checked })} className="size-4 accent-forest-800" /></td>
                      <td className="py-2.5">
                        <button type="button" aria-label="Remove size" onClick={() => setVariants(variants.filter((x) => x.key !== v.key))} className="text-ink-400 hover:text-danger-600"><Trash2 className="size-4" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-xs text-ink-500">
                Stock edits here are logged as inventory adjustments. Removing an existing size deactivates it (past orders keep their record).
              </p>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Visibility">
            <div className="space-y-3.5 p-6">
              <Checkbox label="Active (visible in the shop)" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
              <Checkbox label="Featured" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} />
              <Checkbox label="Bestseller badge" checked={form.is_bestseller} onChange={(e) => setForm({ ...form, is_bestseller: e.target.checked })} />
            </div>
          </Card>
          <Card title="Images">
            <div className="space-y-4 p-6">
              <ImageInput label="Main image" value={form.image_url} onChange={(url) => setForm((f) => ({ ...f, image_url: url }))} />
              <div className="border-t border-line pt-4">
                <p className="field-label">Gallery</p>
                <div className="space-y-3">
                  {form.gallery.map((url, i) => (
                    <div key={i} className="flex items-end gap-2">
                      <div className="flex-1">
                        <ImageInput label={`Image ${i + 1}`} value={url} onChange={(u) => setForm((f) => ({ ...f, gallery: f.gallery.map((g, j) => (j === i ? u : g)) }))} />
                      </div>
                      <button type="button" aria-label="Remove image" onClick={() => setForm((f) => ({ ...f, gallery: f.gallery.filter((_, j) => j !== i) }))} className="mb-3 text-ink-400 hover:text-danger-600"><X className="size-4" /></button>
                    </div>
                  ))}
                  <Button size="sm" variant="ghost" icon={<Plus className="size-4" />} onClick={() => setForm((f) => ({ ...f, gallery: [...f.gallery, ''] }))}>Add gallery image</Button>
                </div>
              </div>
            </div>
          </Card>
          <Card title="Specifications">
            <div className="space-y-4 p-6">
              <TextField label="Origin" value={form.origin} onChange={set('origin')} />
              <TextField label="Ingredients" value={form.ingredients} onChange={set('ingredients')} />
              <TextField label="Shelf life" value={form.shelf_life} onChange={set('shelf_life')} />
              <TextArea label="Storage" rows={2} value={form.storage} onChange={set('storage')} />
            </div>
          </Card>
        </div>
      </div>
    </form>
  )
}
