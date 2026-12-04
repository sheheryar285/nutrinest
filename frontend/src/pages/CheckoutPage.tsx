import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { Banknote, CreditCard, Lock, Tag } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'

import { OrderTotals } from '@/pages/CartPage'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Checkbox, EmptyState, Spinner, TextArea, TextField } from '@/components/ui/primitives'
import { useAuth } from '@/context/AuthContext'
import { useCart } from '@/context/CartContext'
import { useToast } from '@/context/ToastContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ApiError, errorMessage } from '@/lib/api'
import { formatPKR, PAKISTAN_CITIES } from '@/lib/format'
import { checkoutSchema, fieldErrors } from '@/lib/validation'
import type { CheckoutForm } from '@/lib/validation'
import { checkCoupon, fetchAddresses, fetchPaymentOptions, placeOrder } from '@/services/shop'
import type { CouponCheck, PaymentMethod } from '@/types/api'

const EMPTY: CheckoutForm = { full_name: '', phone: '', email: '', address: '', city: '', postal_code: '', notes: '' }

export function CheckoutPage() {
  useDocumentTitle('Checkout')
  const { user, status } = useAuth()
  const { cart, isLoading } = useCart()
  const toast = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [form, setForm] = useState<CheckoutForm>(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [payment, setPayment] = useState<PaymentMethod>('cod')
  const [saveAddress, setSaveAddress] = useState(true)
  const [couponInput, setCouponInput] = useState('')
  const [coupon, setCoupon] = useState<CouponCheck | null>(null)
  const [couponError, setCouponError] = useState<string>()

  const { data: paymentOptions = [] } = useQuery({ queryKey: ['payment-options'], queryFn: fetchPaymentOptions })
  const { data: addresses } = useQuery({ queryKey: ['addresses'], queryFn: fetchAddresses, enabled: Boolean(user) })

  // Prefill from the account and the default saved address.
  useEffect(() => {
    if (!user) return
    const saved = addresses?.find((a) => a.is_default) ?? addresses?.[0]
    setForm((f) => ({
      ...f,
      full_name: f.full_name || saved?.full_name || user.full_name,
      email: f.email || user.email,
      phone: f.phone || (saved?.phone ?? user.phone ?? '').replace(/^\+92/, '0'),
      address: f.address || saved?.address || '',
      city: f.city || saved?.city || '',
      postal_code: f.postal_code || saved?.postal_code || '',
    }))
  }, [user, addresses])

  // A coupon preview is only valid for the cart it was calculated on.
  useEffect(() => {
    if (coupon && coupon.subtotal !== cart.subtotal) setCoupon(null)
  }, [cart.subtotal, coupon])

  const couponMutation = useMutation({
    mutationFn: () => checkCoupon(couponInput.trim()),
    onSuccess: (result) => {
      setCoupon(result)
      setCouponError(undefined)
    },
    onError: (error) => {
      setCoupon(null)
      setCouponError(errorMessage(error))
    },
  })

  const orderMutation = useMutation({
    mutationFn: (data: CheckoutForm) =>
      placeOrder({
        shipping: {
          full_name: data.full_name,
          phone: data.phone,
          email: data.email,
          address: data.address,
          city: data.city,
          postal_code: data.postal_code || undefined,
        },
        payment_method: payment,
        coupon_code: coupon?.code ?? null,
        notes: data.notes || null,
        save_address: saveAddress,
      }),
    onSuccess: (order) => {
      queryClient.invalidateQueries({ queryKey: ['cart'] })
      queryClient.invalidateQueries({ queryKey: ['catalog'] }) // stock levels changed
      queryClient.invalidateQueries({ queryKey: ['orders'] })
      navigate(`/order-confirmation/${order.order_number}`, { replace: true })
    },
    onError: (error) => {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length) {
        const mapped: Record<string, string> = {}
        for (const [key, message] of Object.entries(error.fieldErrors)) mapped[key.replace(/^shipping\./, '')] = message
        setErrors(mapped)
      }
      toast.error(errorMessage(error))
      queryClient.invalidateQueries({ queryKey: ['cart'] })
    },
  })

  if (status === 'loading' || isLoading) return <Spinner />
  if (!user) return <Navigate to="/login" replace state={{ from: '/checkout', reason: 'checkout' }} />
  if (cart.items.length === 0 && !orderMutation.isPending) {
    return (
      <div className="container-page py-12">
        <EmptyState title="Your cart is empty" action={<ButtonLink to="/shop">Continue shopping</ButtonLink>}>
          Add some products before checking out.
        </EmptyState>
      </div>
    )
  }

  const set = (key: keyof CheckoutForm) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    if (errors[key]) setErrors((all) => ({ ...all, [key]: '' }))
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const parsed = checkoutSchema.safeParse(form)
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error))
      toast.error('Please check the highlighted fields.')
      document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
      return
    }
    if (cart.has_issues) {
      toast.error('Some items in your cart need attention. Please review your cart.')
      return
    }
    setErrors({})
    orderMutation.mutate(parsed.data)
  }

  const discount = coupon?.discount_amount

  return (
    <div className="container-page py-12 sm:py-16">
      <h1 className="text-4xl sm:text-5xl">Checkout</h1>
      <form onSubmit={submit} noValidate className="mt-10 grid gap-12 lg:grid-cols-[1fr_400px]">
        <div className="space-y-12">
          <section aria-labelledby="delivery-heading">
            <h2 id="delivery-heading" className="text-2xl">Delivery details</h2>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <TextField label="Full name" autoComplete="name" value={form.full_name} onChange={set('full_name')} error={errors.full_name} className="sm:col-span-2" />
              <TextField label="Mobile number" type="tel" autoComplete="tel" placeholder="0300 1234567" value={form.phone} onChange={set('phone')} error={errors.phone} hint="Our rider will call this number before delivery." />
              <TextField label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} hint="We'll send your order confirmation here." />
              <TextArea label="Street address" autoComplete="street-address" placeholder="House no., street, block / sector, area" rows={3} value={form.address} onChange={set('address')} error={errors.address} className="sm:col-span-2" />
              <div>
                <TextField label="City" list="pk-cities" autoComplete="address-level2" value={form.city} onChange={set('city')} error={errors.city} />
                <datalist id="pk-cities">
                  {PAKISTAN_CITIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              <TextField label="Postal code" optional inputMode="numeric" autoComplete="postal-code" maxLength={5} value={form.postal_code} onChange={set('postal_code')} error={errors.postal_code} />
              <TextArea label="Order notes" optional placeholder="e.g. Please call before arriving, or gift message" rows={2} value={form.notes} onChange={set('notes')} className="sm:col-span-2" />
              <Checkbox label="Save this address to my account" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} className="sm:col-span-2" />
            </div>
          </section>

          <section aria-labelledby="payment-heading">
            <h2 id="payment-heading" className="text-2xl">Payment</h2>
            <div className="mt-6 space-y-3" role="radiogroup" aria-label="Payment method">
              {paymentOptions.map((option) => {
                const Icon = option.method === 'cod' ? Banknote : CreditCard
                const selected = payment === option.method
                return (
                  <label
                    key={option.method}
                    className={clsx(
                      'flex items-start gap-4 rounded-xs border p-5 transition-colors',
                      !option.available && 'cursor-not-allowed border-dashed bg-cream-100/60 opacity-70',
                      option.available && (selected ? 'cursor-pointer border-forest-800 bg-forest-50' : 'cursor-pointer border-line bg-white hover:border-forest-700'),
                    )}
                  >
                    <input
                      type="radio"
                      name="payment"
                      value={option.method}
                      checked={selected}
                      disabled={!option.available}
                      onChange={() => setPayment(option.method)}
                      className="mt-1 accent-forest-800"
                    />
                    <Icon className="mt-0.5 size-5 text-gold-600" strokeWidth={1.5} aria-hidden />
                    <span className="flex-1">
                      <span className="block font-medium text-forest-900">
                        {option.label}
                        {!option.available && <span className="ml-2 text-xs font-normal text-ink-500">Coming soon</span>}
                      </span>
                      <span className="mt-0.5 block text-sm text-ink-500">{option.description}</span>
                    </span>
                  </label>
                )
              })}
            </div>
            <p className="mt-3 text-xs text-ink-500">
              No online payment is taken on this site yet. The card/wallet option is a placeholder for a future payment gateway.
            </p>
          </section>
        </div>

        <aside className="h-fit rounded-xs border border-line bg-white p-7 lg:sticky lg:top-36">
          <h2 className="text-2xl">Your order</h2>
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {cart.items.map((line) => (
              <li key={line.variant_id} className="flex gap-3 py-3.5">
                <div className="relative size-14 shrink-0 overflow-hidden rounded-xs bg-cream-100">
                  {line.image_url && <img src={line.image_url} alt="" className="size-full object-cover" />}
                  <span className="absolute -top-0 -right-0 grid min-w-5 place-items-center rounded-bl-xs bg-forest-800 px-1 text-[0.68rem] font-semibold text-ivory">
                    {line.quantity}
                  </span>
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-medium text-forest-900">{line.product_name}</p>
                  <p className="text-ink-500">{line.weight_label}</p>
                  {line.issue && <p className="text-danger-600">{line.issue}</p>}
                </div>
                <p className="text-sm font-medium tabular-nums">{formatPKR(line.line_total)}</p>
              </li>
            ))}
          </ul>

          <div className="py-5">
            <div className="flex gap-2">
              <label htmlFor="coupon" className="sr-only">Coupon code</label>
              <div className="relative flex-1">
                <Tag className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" aria-hidden />
                <input
                  id="coupon"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Coupon code"
                  className="field-input !py-2.5 pl-9 text-sm uppercase"
                />
              </div>
              <Button variant="secondary" onClick={() => couponMutation.mutate()} loading={couponMutation.isPending} disabled={!couponInput.trim()}>
                Apply
              </Button>
            </div>
            {couponError && <p className="field-error">{couponError}</p>}
            {coupon && (
              <p className="mt-2 flex items-center justify-between text-sm text-forest-700">
                <span>
                  <strong>{coupon.code}</strong> applied{coupon.description ? `: ${coupon.description}` : ''}
                </span>
                <button type="button" onClick={() => { setCoupon(null); setCouponInput('') }} className="text-xs text-ink-500 underline">
                  Remove
                </button>
              </p>
            )}
            {!coupon && !couponError && <p className="mt-2 text-xs text-ink-400">Demo codes: WELCOME10 or EID500</p>}
          </div>

          <OrderTotals cart={cart} discount={discount} />
          <Button type="submit" size="lg" className="mt-6 w-full" loading={orderMutation.isPending} disabled={cart.has_issues} data-testid="place-order">
            <Lock className="size-4" aria-hidden /> Place order
          </Button>
          <p className="mt-4 text-center text-xs leading-relaxed text-ink-500">
            Totals are confirmed by our server when you place the order. By placing your order you agree to our{' '}
            <Link to="/pages/returns" className="underline">freshness &amp; returns policy</Link>.
          </p>
        </aside>
      </form>
    </div>
  )
}
