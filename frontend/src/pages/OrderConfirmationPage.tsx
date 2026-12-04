import { useQuery } from '@tanstack/react-query'
import { CheckCircle2 } from 'lucide-react'
import { useParams } from 'react-router'

import { OrderDetails } from '@/components/order/OrderDetails'
import { ButtonLink } from '@/components/ui/Button'
import { ErrorNotice, Spinner } from '@/components/ui/primitives'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { errorMessage } from '@/lib/api'
import { formatPKR } from '@/lib/format'
import { fetchOrder } from '@/services/shop'

export function OrderConfirmationPage() {
  const { orderNumber = '' } = useParams()
  useDocumentTitle('Order confirmed')
  const { data: order, isLoading, error } = useQuery({
    queryKey: ['orders', orderNumber],
    queryFn: () => fetchOrder(orderNumber),
  })

  if (isLoading) return <Spinner />
  if (!order) return <div className="container-page py-16"><ErrorNotice message={errorMessage(error)} /></div>

  return (
    <div className="container-page py-14 sm:py-20">
      <div className="mx-auto max-w-2xl animate-rise text-center">
        <CheckCircle2 className="mx-auto size-14 text-forest-700" strokeWidth={1.2} aria-hidden />
        <p className="eyebrow mt-6">Order confirmed</p>
        <h1 className="mt-3 text-4xl sm:text-5xl">Thank you, {order.shipping_full_name.split(' ')[0]}!</h1>
        <p className="mt-4 text-ink-500">
          Your order <strong className="text-forest-900" data-testid="order-number">{order.order_number}</strong> has been
          placed. We'll call you on your mobile to confirm before dispatch. Please keep{' '}
          <strong className="text-forest-900">{formatPKR(order.total_amount)}</strong> ready for Cash on Delivery.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink to={`/account/orders/${order.order_number}`} variant="outline">
            Track this order
          </ButtonLink>
          <ButtonLink to="/shop">Continue shopping</ButtonLink>
        </div>
      </div>
      <div className="mx-auto mt-16 max-w-5xl border-t border-line pt-12">
        <OrderDetails order={order} />
      </div>
    </div>
  )
}
