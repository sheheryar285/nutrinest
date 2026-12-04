/**
 * The single HTTP client every service function uses.
 *
 * - baseURL '/api': in development Vite forwards these requests to FastAPI.
 * - A request interceptor attaches the login token to every call.
 * - A response interceptor converts any failure into an ApiError with a
 *   human-readable message, so components never have to dig through Axios
 *   error objects.
 */
import axios, { AxiosError } from 'axios'

const TOKEN_KEY = 'nn_token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  status: number
  fieldErrors: Record<string, string>

  constructor(message: string, status: number, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

type FastApiValidationError = { loc: (string | number)[]; msg: string }

/** Turn FastAPI's 422 detail list into { "shipping.phone": "message" }. */
function parseValidation(detail: FastApiValidationError[]): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const item of detail) {
    const path = item.loc.filter((part) => part !== 'body').join('.')
    errors[path] = item.msg.replace(/^Value error, /, '')
  }
  return errors
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (error instanceof AxiosError) {
    if (!error.response) {
      return new ApiError('Cannot reach the server. Please check your connection.', 0)
    }
    const { status, data } = error.response
    const detail = (data as { detail?: unknown })?.detail
    if (status === 422 && Array.isArray(detail)) {
      const fields = parseValidation(detail as FastApiValidationError[])
      return new ApiError(Object.values(fields)[0] ?? 'Please check the form.', status, fields)
    }
    if (typeof detail === 'string') return new ApiError(detail, status)
    return new ApiError('Something went wrong. Please try again.', status)
  }
  return new ApiError('Something went wrong. Please try again.', 0)
}

export const api = axios.create({ baseURL: '/api', timeout: 20000 })

api.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

/** Called when the server says our token is no longer valid (set by AuthContext). */
let onUnauthorized: (() => void) | null = null
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const apiError = toApiError(error)
    const sentToken = Boolean(error?.config?.headers?.Authorization)
    const isAuthCall = String(error?.config?.url ?? '').startsWith('/auth/login')
    if (apiError.status === 401 && sentToken && !isAuthCall) onUnauthorized?.()
    return Promise.reject(apiError)
  },
)

export function errorMessage(error: unknown): string {
  return toApiError(error).message
}
