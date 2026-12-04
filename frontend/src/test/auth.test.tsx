/** Sign-in, registration and who may open which page. */
import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { admin, customer } from '@/test/fixtures'
import { createFakeServer, loginAs } from '@/test/mockApi'
import { renderApp } from '@/test/render'

describe('login', () => {
  it('validates fields before calling the API', async () => {
    const { user, server } = renderApp('/login')
    await user.click(await screen.findByRole('button', { name: 'Sign in' }))
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument()
    expect(screen.getByText('Enter your password')).toBeInTheDocument()
    expect(server.find('post', '/auth/login')).toHaveLength(0)
  })

  it('shows the server message for wrong credentials', async () => {
    const { user } = renderApp('/login')
    await user.type(await screen.findByLabelText('Email'), customer.email)
    await user.type(screen.getByLabelText('Password'), 'wrong-password1')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Incorrect email or password.')).toBeInTheDocument()
    expect(localStorage.getItem('nn_token')).toBeNull()
  })

  it('sends an admin to the dashboard after signing in', async () => {
    const { user, router } = renderApp('/login')
    await user.type(await screen.findByLabelText('Email'), admin.email)
    await user.type(screen.getByLabelText('Password'), 'Secret123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin'))
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
    expect(localStorage.getItem('nn_token')).toBe(`token-${admin.id}`)
  })
})

describe('registration', () => {
  it('checks the password rules and that both passwords match', async () => {
    const { user, server } = renderApp('/register')
    await user.type(await screen.findByLabelText('Full name'), 'New Person')
    await user.type(screen.getByLabelText('Email'), 'new.person@example.com')
    await user.type(screen.getByLabelText(/^Mobile number/), '999')
    await user.type(screen.getByLabelText('Password'), 'short')
    await user.type(screen.getByLabelText('Confirm password'), 'different')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByText('Use at least 8 characters')).toBeInTheDocument()
    expect(screen.getByText('Passwords do not match')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid Pakistani mobile number, e.g. 0300 1234567')).toBeInTheDocument()
    expect(server.find('post', '/auth/register')).toHaveLength(0)
  })

  it('reports an email that is already registered', async () => {
    const { user } = renderApp('/register')
    await user.type(await screen.findByLabelText('Full name'), 'Copy Cat')
    await user.type(screen.getByLabelText('Email'), customer.email)
    await user.type(screen.getByLabelText('Password'), 'Password123')
    await user.type(screen.getByLabelText('Confirm password'), 'Password123')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('An account with this email already exists.')).toBeInTheDocument()
  })

  it('creates the account and signs the user in', async () => {
    const server = createFakeServer()
    const { user, router } = renderApp('/register', server)
    await user.type(await screen.findByLabelText('Full name'), 'New Person')
    await user.type(screen.getByLabelText('Email'), 'new.person@example.com')
    await user.type(screen.getByLabelText('Password'), 'Password123')
    await user.type(screen.getByLabelText('Confirm password'), 'Password123')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(server.find('post', '/auth/register')[0].body).toEqual({
      full_name: 'New Person',
      email: 'new.person@example.com',
      phone: null,
      password: 'Password123',
    })
    expect(localStorage.getItem('nn_token')).toMatch(/^token-/)
  })
})

describe('route guards', () => {
  it('sends guests from the account area to sign in', async () => {
    const { router } = renderApp('/account/orders')
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  })

  it('sends guests from the admin area to sign in', async () => {
    const { router } = renderApp('/admin')
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  })

  it('does not let a customer open the admin dashboard', async () => {
    loginAs(customer)
    const { router, server } = renderApp('/admin')
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(server.requests.some((r) => r.url.startsWith('/admin'))).toBe(false)
  })

  it('lets an admin open the dashboard, showing figures from the API', async () => {
    loginAs(admin)
    renderApp('/admin')
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
    expect(screen.getByText('Rs 12,000')).toBeInTheDocument()
  })
})
