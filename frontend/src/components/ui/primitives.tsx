import clsx from 'clsx'
import { Loader2, Minus, Plus, Star } from 'lucide-react'
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { useId } from 'react'

import { discountPercent, formatPKR } from '@/lib/format'
import type { Money } from '@/types/api'

// ---------------------------------------------------------------- form fields

interface FieldProps {
  label: string
  error?: string
  hint?: ReactNode
  optional?: boolean
}

export function TextField({
  label,
  error,
  hint,
  optional,
  className,
  id,
  ...props
}: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const autoId = useId()
  const fieldId = id ?? autoId
  return (
    <div className={className}>
      <label htmlFor={fieldId} className="field-label">
        {label}
        {optional && <span className="ml-1 font-normal text-ink-400">(optional)</span>}
      </label>
      <input
        id={fieldId}
        className="field-input"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fieldId}-error` : undefined}
        {...props}
      />
      {error ? (
        <p id={`${fieldId}-error`} className="field-error">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-ink-500">{hint}</p>
      )}
    </div>
  )
}

export function TextArea({
  label,
  error,
  optional,
  className,
  id,
  ...props
}: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const autoId = useId()
  const fieldId = id ?? autoId
  return (
    <div className={className}>
      <label htmlFor={fieldId} className="field-label">
        {label}
        {optional && <span className="ml-1 font-normal text-ink-400">(optional)</span>}
      </label>
      <textarea
        id={fieldId}
        className="field-input min-h-24 resize-y"
        aria-invalid={error ? true : undefined}
        {...props}
      />
      {error && <p className="field-error">{error}</p>}
    </div>
  )
}

export function SelectField({
  label,
  error,
  className,
  id,
  children,
  ...props
}: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const autoId = useId()
  const fieldId = id ?? autoId
  return (
    <div className={className}>
      <label htmlFor={fieldId} className="field-label">
        {label}
      </label>
      <select
        id={fieldId}
        className="field-input appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%23736c62%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[position:right_0.9rem_center] bg-no-repeat pr-9"
        aria-invalid={error ? true : undefined}
        {...props}
      >
        {children}
      </select>
      {error && <p className="field-error">{error}</p>}
    </div>
  )
}

export function Checkbox({
  label,
  className,
  ...props
}: { label: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={clsx('flex cursor-pointer items-center gap-2.5 text-sm text-ink-700', className)}>
      <input type="checkbox" className="size-4 rounded-xs accent-forest-800" {...props} />
      {label}
    </label>
  )
}

// ---------------------------------------------------------------- display

export function Price({
  price,
  compareAt,
  size = 'md',
  className,
}: {
  price: Money
  compareAt?: Money | null
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const off = discountPercent(price, compareAt ?? null)
  return (
    <span className={clsx('inline-flex flex-wrap items-baseline gap-x-2', className)}>
      <span
        className={clsx(
          'font-semibold text-forest-900 tabular-nums',
          size === 'lg' && 'text-2xl',
          size === 'md' && 'text-base',
          size === 'sm' && 'text-sm',
        )}
      >
        {formatPKR(price)}
      </span>
      {off !== null && compareAt && (
        <>
          <span className="text-sm text-ink-400 tabular-nums line-through">
            {formatPKR(compareAt)}
          </span>
          <span className="text-xs font-semibold text-gold-700">Save {off}%</span>
        </>
      )}
    </span>
  )
}

export function StarRating({
  value,
  count,
  size = 'sm',
  showSampleNote = false,
}: {
  value: number | null
  count?: number
  size?: 'sm' | 'md'
  showSampleNote?: boolean
}) {
  if (value === null) return null
  const px = size === 'sm' ? 'size-3.5' : 'size-4.5'
  return (
    <span className="inline-flex items-center gap-1.5 text-ink-500">
      <span className="flex" role="img" aria-label={`Rated ${value} out of 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            aria-hidden
            className={clsx(
              px,
              n <= Math.round(value) ? 'fill-gold-500 text-gold-500' : 'fill-cream-200 text-cream-200',
            )}
          />
        ))}
      </span>
      {count !== undefined && (
        <span className="text-xs tabular-nums">
          {value.toFixed(1)} ({count}){showSampleNote && ' · sample reviews'}
        </span>
      )}
    </span>
  )
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: 'neutral' | 'forest' | 'gold' | 'danger' | 'muted'
  className?: string
}) {
  const tones = {
    neutral: 'bg-cream-100 text-ink-700',
    forest: 'bg-forest-100 text-forest-800',
    gold: 'bg-gold-100 text-gold-700',
    danger: 'bg-danger-50 text-danger-600',
    muted: 'bg-ink-200/50 text-ink-500',
  }
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-xs px-2 py-0.5 text-[0.7rem] font-semibold tracking-wide uppercase',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max,
  disabled,
  size = 'md',
  label = 'Quantity',
}: {
  value: number
  onChange: (value: number) => void
  min?: number
  max: number
  disabled?: boolean
  size?: 'sm' | 'md'
  label?: string
}) {
  const h = size === 'sm' ? 'h-9' : 'h-11'
  return (
    <div
      className={clsx('inline-flex items-center rounded-sm border border-line bg-white', h)}
      role="group"
      aria-label={label}
    >
      <button
        type="button"
        className="grid h-full w-9 place-items-center text-ink-500 hover:text-forest-900 disabled:opacity-30"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={disabled || value <= min}
        aria-label="Decrease quantity"
      >
        <Minus className="size-3.5" />
      </button>
      <span className="w-8 text-center text-sm font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className="grid h-full w-9 place-items-center text-ink-500 hover:text-forest-900 disabled:opacity-30"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={disabled || value >= max}
        aria-label="Increase quantity"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  )
}

export function Spinner({ className, label = 'Loading' }: { className?: string; label?: string }) {
  return (
    <div className={clsx('flex items-center justify-center py-16 text-ink-400', className)} role="status">
      <Loader2 className="size-6 animate-spin" aria-hidden />
      <span className="sr-only">{label}</span>
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx('animate-pulse rounded-xs bg-cream-200/70', className)} />
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon?: ReactNode
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      {icon && <div className="mb-5 text-gold-500">{icon}</div>}
      <h3 className="text-2xl">{title}</h3>
      {children && <div className="mt-2 max-w-md text-ink-500">{children}</div>}
      {action && <div className="mt-7">{action}</div>}
    </div>
  )
}

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-sm border border-danger-600/20 bg-danger-50 px-5 py-4 text-sm text-danger-600">
      {message}
      {onRetry && (
        <button type="button" onClick={onRetry} className="ml-3 font-semibold underline underline-offset-2">
          Try again
        </button>
      )}
    </div>
  )
}

export function SectionHeading({
  eyebrow,
  title,
  children,
  action,
  align = 'left',
}: {
  eyebrow?: string
  title: string
  children?: ReactNode
  action?: ReactNode
  align?: 'left' | 'center'
}) {
  return (
    <div
      className={clsx(
        'mb-10 flex flex-col gap-4 sm:mb-12',
        align === 'center' ? 'items-center text-center' : 'sm:flex-row sm:items-end sm:justify-between',
      )}
    >
      <div className={clsx(align === 'center' && 'max-w-2xl')}>
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h2 className="text-3xl leading-tight sm:text-[2.6rem]">{title}</h2>
        {children && <p className="mt-3 max-w-xl text-ink-500">{children}</p>}
      </div>
      {action}
    </div>
  )
}
