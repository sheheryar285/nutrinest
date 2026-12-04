import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { TooltipContentProps, TooltipValueType } from 'recharts'

type TipProps = TooltipContentProps<TooltipValueType, string | number>

import { AdminHeader, Card } from '@/admin/AdminLayout'
import { StatusBadge } from '@/components/order/OrderDetails'
import { ErrorNotice, Skeleton } from '@/components/ui/primitives'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { errorMessage } from '@/lib/api'
import { formatDate, formatPKR, ORDER_STATUS_LABEL } from '@/lib/format'
import { fetchStats } from '@/services/admin'

// Single-series charts use one validated hue (passes chroma, contrast & CVD checks
// against the white card surface). Text stays in ink tokens, never the series color.
const CHART = '#1f7a4d'
const GRID = '#ece5d8'
const AXIS_TEXT = '#736c62'

const shortPKR = (v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))

function Stat({ label, value, note, href }: { label: string; value: string; note?: string; href?: string }) {
  const body = (
    <>
      <p className="text-xs font-medium tracking-wide text-ink-500 uppercase">{label}</p>
      <p className="mt-2 font-display text-[2rem] leading-none text-forest-900 tabular-nums">{value}</p>
      {note && <p className="mt-2 text-xs text-ink-500">{note}</p>}
    </>
  )
  return href ? (
    <Link to={href} className="group relative rounded-sm border border-line bg-white p-5 transition-colors hover:border-forest-700">
      {body}
      <ArrowUpRight className="absolute top-4 right-4 size-4 text-ink-400 group-hover:text-forest-800" aria-hidden />
    </Link>
  ) : (
    <div className="rounded-sm border border-line bg-white p-5">{body}</div>
  )
}

function RevenueTooltip({ active, payload }: TipProps) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload as { day: string; revenue: number; orders: number }
  return (
    <div className="rounded-sm border border-line bg-white px-3 py-2 text-xs shadow-card">
      <p className="text-sm font-semibold text-ink-900 tabular-nums">{formatPKR(point.revenue)}</p>
      <p className="text-ink-500">
        {point.orders} {point.orders === 1 ? 'order' : 'orders'} · {formatDate(point.day)}
      </p>
    </div>
  )
}

function BarTooltip({ active, payload, label }: TipProps) {
  if (!active || !payload?.length) return null
  const value = Number(payload[0].value)
  const isMoney = payload[0].dataKey === 'revenue'
  return (
    <div className="rounded-sm border border-line bg-white px-3 py-2 text-xs shadow-card">
      <p className="text-sm font-semibold text-ink-900 tabular-nums">{isMoney ? formatPKR(value) : value}</p>
      <p className="text-ink-500">{label}</p>
    </div>
  )
}

export function DashboardPage() {
  useDocumentTitle('Admin dashboard')
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['admin', 'stats'], queryFn: fetchStats })

  if (error) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />
  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-60" />
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <Skeleton className="h-80" />
      </div>
    )
  }

  const daily = data.sales_last_30_days.map((d) => ({ ...d, revenue: Number(d.revenue) }))
  const revenue30 = daily.reduce((sum, d) => sum + d.revenue, 0)
  const statusData = data.orders_by_status.map((s) => ({ status: ORDER_STATUS_LABEL[s.status], count: s.count }))
  const categoryData = data.sales_by_category.map((c) => ({ category: c.category, revenue: Number(c.revenue) }))

  return (
    <div className="space-y-6">
      <AdminHeader title="Dashboard" description="Live figures calculated from the orders, products and customers in the database." />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Total sales" value={formatPKR(data.total_sales)} note="All orders except cancelled" />
        <Stat label="Total orders" value={String(data.total_orders)} note={`${data.pending_orders} awaiting confirmation`} href="/admin/orders" />
        <Stat label="Customers" value={String(data.total_customers)} note="Registered customer accounts" href="/admin/customers" />
        <Stat label="Active products" value={String(data.active_products)} note={`Avg. order ${formatPKR(data.average_order_value)}`} href="/admin/products" />
      </div>

      {data.low_stock_variants > 0 && (
        <Link to="/admin/inventory?low_stock=true" className="flex items-center gap-3 rounded-sm border border-gold-400/50 bg-gold-100 px-5 py-3.5 text-sm text-gold-700 hover:border-gold-500">
          <AlertTriangle className="size-4.5" aria-hidden />
          <span>
            <strong>{data.low_stock_variants}</strong> product sizes are low on stock (10 or fewer). Review inventory →
          </span>
        </Link>
      )}

      <Card title="Revenue, last 30 days" action={<span className="text-sm font-semibold tabular-nums">{formatPKR(revenue30)}</span>}>
        <div className="h-72 px-2 pt-4 pb-2" role="img" aria-label={`Daily revenue for the last 30 days, totalling ${formatPKR(revenue30)}`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={daily} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={CHART} stopOpacity={0.18} />
                  <stop offset="100%" stopColor={CHART} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis
                dataKey="day"
                tickFormatter={(d: string) => new Date(d).toLocaleDateString('en-PK', { day: 'numeric', month: 'short' })}
                tick={{ fill: AXIS_TEXT, fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: GRID }}
                minTickGap={24}
              />
              <YAxis tickFormatter={shortPKR} tick={{ fill: AXIS_TEXT, fontSize: 11 }} tickLine={false} axisLine={false} width={44} />
              <Tooltip content={RevenueTooltip} cursor={{ stroke: AXIS_TEXT, strokeWidth: 1, strokeDasharray: '3 3' }} />
              <Area type="monotone" dataKey="revenue" stroke={CHART} strokeWidth={2} fill="url(#revenueFill)" activeDot={{ r: 4.5, stroke: '#fff', strokeWidth: 2 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <details className="border-t border-line px-6 py-3 text-sm">
          <summary className="cursor-pointer text-ink-500 hover:text-ink-900">Show as table</summary>
          <table className="mt-3 w-full text-left text-xs">
            <thead className="text-ink-500"><tr><th className="py-1 font-medium">Day</th><th className="font-medium">Orders</th><th className="text-right font-medium">Revenue</th></tr></thead>
            <tbody className="tabular-nums">
              {daily.filter((d) => d.orders > 0).map((d) => (
                <tr key={d.day} className="border-t border-line/60"><td className="py-1">{formatDate(d.day)}</td><td>{d.orders}</td><td className="text-right">{formatPKR(d.revenue)}</td></tr>
              ))}
            </tbody>
          </table>
        </details>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Sales by category">
          <div className="px-2 pt-4 pb-3" style={{ height: Math.max(180, categoryData.length * 34 + 30) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} layout="vertical" margin={{ top: 0, right: 20, bottom: 0, left: 0 }} barCategoryGap={4}>
                <CartesianGrid horizontal={false} stroke={GRID} />
                <XAxis type="number" tickFormatter={shortPKR} tick={{ fill: AXIS_TEXT, fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="category" width={124} tick={{ fill: '#48433b', fontSize: 12 }} tickLine={false} axisLine={false} />
                <Tooltip content={BarTooltip} cursor={{ fill: '#f5efe3' }} />
                <Bar dataKey="revenue" fill={CHART} radius={[0, 4, 4, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Orders by status">
          <div className="h-64 px-2 pt-4 pb-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusData} margin={{ top: 16, right: 16, bottom: 0, left: 0 }} barCategoryGap="28%">
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="status" tick={{ fill: '#48433b', fontSize: 11 }} tickLine={false} axisLine={{ stroke: GRID }} interval={0} />
                <YAxis allowDecimals={false} tick={{ fill: AXIS_TEXT, fontSize: 11 }} tickLine={false} axisLine={false} width={32} />
                <Tooltip content={BarTooltip} cursor={{ fill: '#f5efe3' }} />
                <Bar dataKey="count" fill={CHART} radius={[4, 4, 0, 0]} maxBarSize={36} label={{ position: 'top', fill: '#48433b', fontSize: 11 }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_1.3fr]">
        <Card title="Top products by revenue">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-ink-500">
              <tr><th className="px-6 py-2.5 font-medium">Product</th><th className="py-2.5 text-right font-medium">Units</th><th className="px-6 py-2.5 text-right font-medium">Revenue</th></tr>
            </thead>
            <tbody>
              {data.top_products.map((p) => (
                <tr key={p.name} className="border-t border-line">
                  <td className="px-6 py-3">{p.name}</td>
                  <td className="py-3 text-right tabular-nums">{p.units_sold}</td>
                  <td className="px-6 py-3 text-right font-medium tabular-nums">{formatPKR(p.revenue)}</td>
                </tr>
              ))}
              {data.top_products.length === 0 && <tr><td colSpan={3} className="px-6 py-6 text-center text-ink-500">No sales yet</td></tr>}
            </tbody>
          </table>
        </Card>

        <Card title="Recent orders" action={<Link to="/admin/orders" className="text-sm text-forest-800 hover:underline">View all</Link>}>
          <table className="w-full text-sm">
            <tbody>
              {data.recent_orders.map((o) => (
                <tr key={o.id} className="border-t border-line first:border-t-0">
                  <td className="px-6 py-3">
                    <Link to={`/admin/orders/${o.id}`} className="font-medium text-forest-900 hover:underline">{o.order_number}</Link>
                    <p className="text-xs text-ink-500">{o.customer_name} · {formatDate(o.created_at)}</p>
                  </td>
                  <td className="py-3"><StatusBadge status={o.order_status} /></td>
                  <td className="px-6 py-3 text-right font-medium tabular-nums">{formatPKR(o.total_amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  )
}
