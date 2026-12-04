/**
 * Who is logged in.
 *
 * The login token is kept in localStorage so the user stays logged in after a
 * page refresh. On start-up we ask the API "who am I?" (/auth/me) to confirm the
 * token is still valid. The *server* decides what the user may do; this context
 * only decides what to show.
 */
import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

import { setUnauthorizedHandler, tokenStore } from '@/lib/api'
import * as shop from '@/services/shop'
import type { User } from '@/types/api'

type AuthStatus = 'loading' | 'authenticated' | 'guest'

interface AuthApi {
  user: User | null
  status: AuthStatus
  isAdmin: boolean
  login: (email: string, password: string) => Promise<User>
  register: (input: Parameters<typeof shop.register>[0]) => Promise<User>
  logout: () => void
  setUser: (user: User) => void
}

const AuthContext = createContext<AuthApi | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthStatus>(tokenStore.get() ? 'loading' : 'guest')

  const logout = useCallback(() => {
    tokenStore.clear()
    setUser(null)
    setStatus('guest')
    // Forget everything fetched for the previous user (cart, orders, admin data...).
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'catalog' })
  }, [queryClient])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    return () => setUnauthorizedHandler(null)
  }, [logout])

  useEffect(() => {
    if (!tokenStore.get()) return
    shop
      .fetchMe()
      .then((me) => {
        setUser(me)
        setStatus('authenticated')
      })
      .catch(() => logout())
  }, [logout])

  const login = useCallback(async (email: string, password: string) => {
    const result = await shop.login(email, password)
    tokenStore.set(result.access_token)
    setUser(result.user)
    setStatus('authenticated')
    return result.user
  }, [])

  const register = useCallback(async (input: Parameters<typeof shop.register>[0]) => {
    const result = await shop.register(input)
    tokenStore.set(result.access_token)
    setUser(result.user)
    setStatus('authenticated')
    return result.user
  }, [])

  const value = useMemo<AuthApi>(
    () => ({
      user,
      status,
      isAdmin: user?.role === 'admin',
      login,
      register,
      logout,
      setUser,
    }),
    [user, status, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthApi {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
