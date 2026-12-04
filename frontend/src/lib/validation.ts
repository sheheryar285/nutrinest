/**
 * Client-side validation with Zod. This gives instant feedback in the browser,
 * but it is only a convenience: the FastAPI backend validates everything again,
 * because a browser can be bypassed.
 */
import { z } from 'zod'

export const pkPhone = z
  .string()
  .trim()
  .refine((v) => /^(?:\+92|0092|92|0)?3\d{9}$/.test(v.replace(/[\s\-()]/g, '')), {
    message: 'Enter a valid Pakistani mobile number, e.g. 0300 1234567',
  })

export const checkoutSchema = z.object({
  full_name: z.string().trim().min(2, 'Please enter your full name').max(120),
  phone: pkPhone,
  email: z.string().trim().email('Enter a valid email address'),
  address: z.string().trim().min(10, 'Please enter your full street address (house, street, area)').max(500),
  city: z.string().trim().min(2, 'Please enter your city').max(80),
  postal_code: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d{5}$/.test(v), { message: 'Postal code must be 5 digits' }),
  notes: z.string().max(1000).optional(),
})

export type CheckoutForm = z.infer<typeof checkoutSchema>

export const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Please enter your name').max(120),
    email: z.string().trim().email('Enter a valid email address'),
    phone: z.string().trim().refine((v) => v === '' || pkPhone.safeParse(v).success, {
      message: 'Enter a valid Pakistani mobile number, e.g. 0300 1234567',
    }),
    password: z
      .string()
      .min(8, 'Use at least 8 characters')
      .regex(/[A-Za-z]/, 'Include at least one letter')
      .regex(/\d/, 'Include at least one number'),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: 'Passwords do not match', path: ['confirm'] })

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
})

/** Convert a Zod error into { field: firstMessage }. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = issue.path.join('.')
    if (!errors[key]) errors[key] = issue.message
  }
  return errors
}
