import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'

import { Button } from '@/components/ui/Button'
import { ErrorNotice, TextField } from '@/components/ui/primitives'
import { useAuth } from '@/context/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ApiError, errorMessage } from '@/lib/api'
import { fieldErrors, loginSchema, registerSchema } from '@/lib/validation'

type RedirectState = { from?: string; reason?: string } | null

function AuthShell({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-[calc(100vh-12rem)] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <img src="/images/products/ajwa-dates-2.webp" alt="" className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-forest-950/80 to-forest-950/10" />
        <blockquote className="absolute inset-x-12 bottom-12 max-w-md text-ivory">
          <p className="font-display text-3xl leading-snug">“A handful of dates and a few almonds: the oldest wellness ritual we know.”</p>
          <footer className="mt-4 text-sm text-forest-100">From the NutriNest kitchen</footer>
        </blockquote>
      </div>
      <div className="flex items-center justify-center px-5 py-14 sm:px-10">
        <div className="w-full max-w-md animate-rise">
          <h1 className="text-4xl">{title}</h1>
          <p className="mt-2 text-ink-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  )
}

function useRedirectTarget() {
  const location = useLocation()
  const state = location.state as RedirectState
  return { from: state?.from ?? '/', reason: state?.reason }
}

export function LoginPage() {
  useDocumentTitle('Sign in')
  const { login, user } = useAuth()
  const navigate = useNavigate()
  const { from, reason } = useRedirectTarget()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string>()
  const [busy, setBusy] = useState(false)

  // Once signed in (also right after submit), leave this page: admins go to the dashboard.
  if (user) return <Navigate to={user.role === 'admin' && from === '/' ? '/admin' : from} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const parsed = loginSchema.safeParse({ email, password })
    if (!parsed.success) return setErrors(fieldErrors(parsed.error))
    setErrors({})
    setFormError(undefined)
    setBusy(true)
    try {
      const me = await login(parsed.data.email, parsed.data.password)
      navigate(me.role === 'admin' && from === '/' ? '/admin' : from, { replace: true })
    } catch (error) {
      setFormError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle={
        <>
          New to NutriNest?{' '}
          <Link to="/register" state={{ from }} className="link-underline font-medium text-forest-800">
            Create an account
          </Link>
        </>
      }
    >
      {reason === 'checkout' && (
        <p className="mb-6 rounded-xs bg-gold-100 px-4 py-3 text-sm text-gold-700">
          Please sign in or create an account to complete your order. Your cart will be kept.
        </p>
      )}
      <form onSubmit={submit} noValidate className="space-y-5">
        {formError && <ErrorNotice message={formError} />}
        <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        <TextField label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Sign in
        </Button>
      </form>
      <div className="mt-8 rounded-xs border border-dashed border-cream-300 p-4 text-xs leading-relaxed text-ink-500">
        <p className="font-semibold text-ink-700">Demo accounts</p>
        <p>Customer: ayesha.khan@example.com / Customer@123</p>
        <p>Admin: admin@nutrinest.pk / Admin@12345</p>
      </div>
    </AuthShell>
  )
}

export function RegisterPage() {
  useDocumentTitle('Create an account')
  const { register, user } = useAuth()
  const navigate = useNavigate()
  const { from } = useRedirectTarget()
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '', confirm: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string>()
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={from} replace />

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const parsed = registerSchema.safeParse(form)
    if (!parsed.success) return setErrors(fieldErrors(parsed.error))
    setErrors({})
    setFormError(undefined)
    setBusy(true)
    try {
      const { confirm: _confirm, ...input } = parsed.data
      await register(input)
      navigate(from, { replace: true })
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors)
      setFormError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle={
        <>
          Already have one?{' '}
          <Link to="/login" state={{ from }} className="link-underline font-medium text-forest-800">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-5">
        {formError && <ErrorNotice message={formError} />}
        <TextField label="Full name" autoComplete="name" value={form.full_name} onChange={set('full_name')} error={errors.full_name} />
        <TextField label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} />
        <TextField label="Mobile number" optional type="tel" autoComplete="tel" placeholder="0300 1234567" value={form.phone} onChange={set('phone')} error={errors.phone} />
        <TextField label="Password" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} error={errors.password} hint="At least 8 characters, with a letter and a number." />
        <TextField label="Confirm password" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Create account
        </Button>
        <p className="text-center text-xs text-ink-500">
          By creating an account you agree to our <Link to="/pages/privacy" className="underline">privacy policy</Link>.
        </p>
      </form>
    </AuthShell>
  )
}
