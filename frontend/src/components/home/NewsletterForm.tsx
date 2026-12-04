import clsx from 'clsx'
import { useState } from 'react'
import type { FormEvent } from 'react'

import { Button } from '@/components/ui/Button'
import { errorMessage } from '@/lib/api'
import { subscribeNewsletter } from '@/services/catalog'

export function NewsletterForm({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<{ kind: 'idle' | 'ok' | 'error'; message?: string }>({ kind: 'idle' })
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const message = await subscribeNewsletter(email)
      setState({ kind: 'ok', message })
      setEmail('')
    } catch (error) {
      setState({ kind: 'error', message: errorMessage(error) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="w-full" noValidate>
      <div className="flex gap-2">
        <label htmlFor={`newsletter-${tone}`} className="sr-only">
          Email address
        </label>
        <input
          id={`newsletter-${tone}`}
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email address"
          className={clsx(
            'h-11 min-w-0 flex-1 rounded-sm border px-4 text-sm focus:outline-none',
            tone === 'dark'
              ? 'border-white/20 bg-white/5 text-ivory placeholder:text-forest-200/70 focus:border-gold-400'
              : 'border-line bg-white text-ink-900 placeholder:text-ink-400 focus:border-forest-700',
          )}
        />
        <Button type="submit" variant={tone === 'dark' ? 'gold' : 'primary'} loading={busy}>
          Subscribe
        </Button>
      </div>
      {state.kind !== 'idle' && (
        <p
          role="status"
          className={clsx(
            'mt-2 text-sm',
            state.kind === 'ok' ? (tone === 'dark' ? 'text-gold-400' : 'text-forest-700') : 'text-danger-600',
            state.kind === 'error' && tone === 'dark' && 'text-[#f2a99b]',
          )}
        >
          {state.message}
        </p>
      )}
    </form>
  )
}
