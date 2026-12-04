/** Cart maths (done by the server) and the checkout form. */
import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { customer } from '@/test/fixtures'
import { createFakeServer, loginAs } from '@/test/mockApi'
import { renderApp } from '@/test/render'

const lineFor = (name: string) =>
  screen.getAllByTestId('cart-line').find((el) => el.textContent?.includes(name))!

describe('guest cart', () => {
  it('shows server-calculated totals and updates them on quantity change and removal', async () => {
    localStorage.setItem(
      'nn_guest_cart',
      JSON.stringify([
        { variant_id: 11, quantity: 1 }, // Mamra 250g, Rs 2,450
        { variant_id: 21, quantity: 2 }, // California 250g, Rs 950
      ]),
    )
    const { user, server } = renderApp('/cart')

    await waitFor(() => expect(screen.getAllByTestId('cart-line')).toHaveLength(2))
    expect(screen.getByTestId('summary-subtotal')).toHaveTextContent('Rs 4,350')
    expect(screen.getByTestId('summary-shipping')).toHaveTextContent('Rs 250')
    expect(screen.getByTestId('summary-total')).toHaveTextContent('Rs 4,600')

    // 2 x 2,450 + 2 x 950 = 6,800, which is over the free-delivery threshold.
    await user.click(within(lineFor('Mamra Almonds')).getByRole('button', { name: 'Increase quantity' }))
    await waitFor(() => expect(screen.getByTestId('summary-subtotal')).toHaveTextContent('Rs 6,800'))
    expect(screen.getByTestId('summary-shipping')).toHaveTextContent('Free')
    expect(screen.getByTestId('summary-total')).toHaveTextContent('Rs 6,800')

    await user.click(screen.getByRole('button', { name: 'Remove California Almonds from cart' }))
    await waitFor(() => expect(screen.getAllByTestId('cart-line')).toHaveLength(1))
    expect(screen.getByTestId('summary-total')).toHaveTextContent('Rs 5,150')

    // The browser only ever sends variant ids and quantities for pricing.
    const sent = server.find('post', '/cart/preview').at(-1)?.body
    expect(sent).toEqual({ items: [{ variant_id: 11, quantity: 2 }] })
  })

  it('shows an empty state when there is nothing in the cart', async () => {
    renderApp('/cart')
    expect(await screen.findByText('Your cart is empty')).toBeInTheDocument()
  })

  it('merges the guest cart into the account cart on login', async () => {
    localStorage.setItem('nn_guest_cart', JSON.stringify([{ variant_id: 31, quantity: 3 }]))
    const server = createFakeServer()
    const { user } = renderApp('/login', server)
    await user.type(await screen.findByLabelText('Email'), customer.email)
    await user.type(screen.getByLabelText('Password'), 'Secret123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => expect(server.find('post', '/cart/merge')).toHaveLength(1))
    expect(server.find('post', '/cart/merge')[0].body).toEqual({ items: [{ variant_id: 31, quantity: 3 }] })
    await waitFor(() => expect(screen.getByTestId('cart-count')).toHaveTextContent('3'))
    await waitFor(() => expect(JSON.parse(localStorage.getItem('nn_guest_cart')!)).toEqual([]))
  })
})

describe('checkout', () => {
  it('sends guests to the sign-in page first', async () => {
    localStorage.setItem('nn_guest_cart', JSON.stringify([{ variant_id: 31, quantity: 1 }]))
    const { router } = renderApp('/checkout')
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(await screen.findByText(/sign in or create an account to complete your order/i)).toBeInTheDocument()
  })

  it('validates the form, then places a Cash on Delivery order without sending any prices', async () => {
    const server = createFakeServer()
    server.carts.set(customer.id, [{ id: 1, variant_id: 31, quantity: 2 }]) // 2 x Rs 3,200
    loginAs(customer)
    const { user, router } = renderApp('/checkout', server)

    const name = await screen.findByLabelText('Full name')
    await waitFor(() => expect(name).toHaveValue('Test Customer')) // prefilled from the account
    expect(screen.getByTestId('summary-total')).toHaveTextContent('Rs 6,400')

    await user.clear(name)
    await user.clear(screen.getByLabelText('Mobile number'))
    await user.type(screen.getByLabelText('Mobile number'), '12345')
    await user.type(screen.getByLabelText(/^Postal code/), '12')
    await user.click(screen.getByTestId('place-order'))

    expect(await screen.findByText('Please enter your full name')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid Pakistani mobile number, e.g. 0300 1234567')).toBeInTheDocument()
    expect(screen.getByText('Please enter your full street address (house, street, area)')).toBeInTheDocument()
    expect(screen.getByText('Please enter your city')).toBeInTheDocument()
    expect(screen.getByText('Postal code must be 5 digits')).toBeInTheDocument()
    expect(server.find('post', '/orders')).toHaveLength(0)

    await user.type(name, 'Test Customer')
    await user.clear(screen.getByLabelText('Mobile number'))
    await user.type(screen.getByLabelText('Mobile number'), '0300 1234567')
    await user.type(screen.getByLabelText('Street address'), 'House 12, Street 4, Gulberg III')
    await user.type(screen.getByLabelText('City'), 'Lahore')
    await user.clear(screen.getByLabelText(/^Postal code/))
    await user.type(screen.getByLabelText(/^Postal code/), '54000')
    await user.click(screen.getByTestId('place-order'))

    await waitFor(() => expect(server.find('post', '/orders')).toHaveLength(1))
    const body = server.find('post', '/orders')[0].body as Record<string, unknown>
    expect(body).toMatchObject({
      payment_method: 'cod',
      shipping: { full_name: 'Test Customer', city: 'Lahore', postal_code: '54000' },
    })
    // The order request names no items and no amounts: the server builds it from its own cart.
    const json = JSON.stringify(body)
    for (const key of ['price', 'total', 'subtotal', 'items', 'shipping_fee']) {
      expect(json).not.toContain(`"${key}`)
    }

    await waitFor(() => expect(router.state.location.pathname).toBe('/order-confirmation/NN-261203-0001'))
    expect(await screen.findByTestId('order-number')).toHaveTextContent('NN-261203-0001')
  })
})
