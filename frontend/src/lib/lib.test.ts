/** Unit tests for the small pure helpers: money formatting, validation, error parsing. */
import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'

import { ApiError, toApiError } from '@/lib/api'
import { discountPercent, formatPKR } from '@/lib/format'
import { checkoutSchema, pkPhone, registerSchema } from '@/lib/validation'

describe('formatPKR', () => {
  it('formats decimal strings as rupees without paisa when whole', () => {
    expect(formatPKR('2450.00')).toBe('Rs 2,450')
    expect(formatPKR(950)).toBe('Rs 950')
  })
  it('keeps paisa when present', () => {
    expect(formatPKR('99.50')).toBe('Rs 99.50')
  })
})

describe('discountPercent', () => {
  it('is null without a higher compare-at price', () => {
    expect(discountPercent('950.00', null)).toBeNull()
    expect(discountPercent('950.00', '900.00')).toBeNull()
  })
  it('rounds the saving to a whole percent', () => {
    expect(discountPercent('950.00', '1100.00')).toBe(14)
  })
})

describe('Pakistani mobile numbers', () => {
  it.each(['03001234567', '0300 1234567', '+923001234567', '0300-1234567'])('accepts %s', (n) => {
    expect(pkPhone.safeParse(n).success).toBe(true)
  })
  it.each(['12345', '04001234567', '0300123456', 'abc'])('rejects %s', (n) => {
    expect(pkPhone.safeParse(n).success).toBe(false)
  })
})

describe('form schemas', () => {
  it('accepts a complete checkout form', () => {
    const result = checkoutSchema.safeParse({
      full_name: 'Ayesha Khan',
      phone: '0300 1234567',
      email: 'ayesha@example.com',
      address: 'House 1, Street 2, Gulberg',
      city: 'Lahore',
      postal_code: '',
    })
    expect(result.success).toBe(true)
  })
  it('requires a password with a letter and a number', () => {
    const base = { full_name: 'A B', email: 'a@b.co', phone: '', confirm: 'abcdefgh' }
    expect(registerSchema.safeParse({ ...base, password: 'abcdefgh' }).success).toBe(false)
    expect(registerSchema.safeParse({ ...base, password: 'abcdefg1', confirm: 'abcdefg1' }).success).toBe(true)
  })
})

describe('toApiError', () => {
  const failure = (status: number, data: unknown) =>
    new AxiosError('failed', 'ERR', undefined, null, {
      status,
      statusText: '',
      data,
      headers: {},
      config: { headers: new AxiosHeaders() },
    })

  it('keeps the server message', () => {
    const error = toApiError(failure(409, { detail: 'Only 3 left in stock.' }))
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ message: 'Only 3 left in stock.', status: 409 })
  })
  it('turns FastAPI validation errors into field errors', () => {
    const error = toApiError(
      failure(422, { detail: [{ loc: ['body', 'shipping', 'phone'], msg: 'Value error, Invalid phone' }] }),
    )
    expect(error.fieldErrors).toEqual({ 'shipping.phone': 'Invalid phone' })
    expect(error.message).toBe('Invalid phone')
  })
  it('explains a network failure', () => {
    expect(toApiError(new AxiosError('Network Error')).message).toMatch(/Cannot reach the server/)
  })
})
