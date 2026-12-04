import clsx from 'clsx'
import { Link } from 'react-router'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path
        d="M16 3.5c-5.6 4.2-8.5 9.6-8.5 15 0 5.2 3.8 9.4 8.5 9.4s8.5-4.2 8.5-9.4c0-5.4-2.9-10.8-8.5-15z"
        fill="currentColor"
      />
      <path d="M16 8.5v17" stroke="var(--color-ivory)" strokeWidth="1.4" strokeLinecap="round" opacity=".8" />
      <path
        d="M16 14.5c-2 0-3.6-1-4.4-2.6M16 19c2.2 0 3.9-1.1 4.6-2.8"
        stroke="var(--color-ivory)"
        strokeWidth="1.2"
        strokeLinecap="round"
        fill="none"
        opacity=".6"
      />
    </svg>
  )
}

export function Logo({ tone = 'dark', className }: { tone?: 'dark' | 'light'; className?: string }) {
  return (
    <Link
      to="/"
      className={clsx('group inline-flex items-center gap-2.5', className)}
      aria-label="NutriNest home"
    >
      <LogoMark className={clsx('size-7', tone === 'dark' ? 'text-gold-500' : 'text-gold-400')} />
      <span
        className={clsx(
          'font-display text-[1.6rem] leading-none font-medium tracking-[-0.02em]',
          tone === 'dark' ? 'text-forest-900' : 'text-ivory',
        )}
      >
        Nutri<span className="italic">Nest</span>
      </span>
    </Link>
  )
}
