/** Browsing: navigation, search, filters and choosing a package size. */
import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderApp } from '@/test/render'

describe('navigation and search', () => {
  it('renders the homepage with products from the API', async () => {
    renderApp('/')
    expect(await screen.findAllByText('Mamra Almonds')).not.toHaveLength(0)
    expect(screen.getByRole('search')).toBeInTheDocument()
  })

  it('searching from the header opens the shop with matching products', async () => {
    const { user, router, server } = renderApp('/')
    const box = screen.getByPlaceholderText('Search almonds, ajwa dates, gift boxes…')
    await user.type(box, 'ajwa{Enter}')

    await waitFor(() => expect(router.state.location.search).toBe('?q=ajwa'))
    expect(await screen.findByRole('heading', { level: 1, name: /Results for “ajwa”/ })).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByTestId('product-card')).toHaveLength(1))
    expect(server.find('get', '/products').at(-1)?.params.q).toBe('ajwa')
  })

  it('shows a 404 page for unknown URLs', async () => {
    renderApp('/no-such-page')
    expect(await screen.findByText(/not found|can't find|couldn't find/i)).toBeInTheDocument()
  })
})

describe('shop filters', () => {
  it('sends the chosen filters to the API and shows the result', async () => {
    const { user, server, router } = renderApp('/shop')
    await waitFor(() => expect(screen.getAllByTestId('product-card')).toHaveLength(3))

    await user.click(screen.getByLabelText('Best sellers'))
    await waitFor(() => expect(screen.getAllByTestId('product-card')).toHaveLength(1))
    expect(server.find('get', '/products').at(-1)?.params).toMatchObject({ bestseller: true })
    expect(router.state.location.search).toContain('bestseller=true')

    await user.click(screen.getByLabelText('Best sellers'))
    await user.type(screen.getByLabelText('Minimum price'), '900')
    await user.type(screen.getByLabelText('Maximum price'), '1000')
    await user.click(screen.getByRole('button', { name: 'Go' }))

    await waitFor(() =>
      expect(server.find('get', '/products').at(-1)?.params).toMatchObject({ min_price: 900, max_price: 1000 }),
    )
    await waitFor(() => expect(screen.getAllByTestId('product-card')).toHaveLength(1))
    expect(screen.getByTestId('product-card')).toHaveTextContent('California Almonds')
  })

  it('filters by category from the URL', async () => {
    const { server } = renderApp('/shop/dates')
    await waitFor(() => expect(screen.getAllByTestId('product-card')).toHaveLength(1))
    expect(server.find('get', '/products').at(-1)?.params.category).toBe('dates')
  })
})

describe('product page', () => {
  it('updates the price when a different package size is chosen', async () => {
    const { user } = renderApp('/product/mamra-almonds')
    const price = await screen.findByTestId('product-price')
    expect(price).toHaveTextContent('Rs 2,450')

    const sizes = screen.getAllByRole('radiogroup', { name: 'Package size' })[0]
    await user.click(within(sizes).getByRole('radio', { name: '500g' }))
    expect(screen.getByTestId('product-price')).toHaveTextContent('Rs 4,700')
    expect(screen.getByTestId('add-to-cart')).toHaveTextContent('Rs 4,700')

    // Sold-out sizes are shown but cannot be selected.
    expect(within(sizes).getByRole('radio', { name: '1kg' })).toBeDisabled()
  })

  it('adds the chosen size and quantity to the cart', async () => {
    const { user } = renderApp('/product/mamra-almonds')
    await screen.findByTestId('product-price')
    const sizes = screen.getAllByRole('radiogroup', { name: 'Package size' })[0]
    await user.click(within(sizes).getByRole('radio', { name: '500g' }))
    await user.click(screen.getAllByRole('button', { name: 'Increase quantity' })[0])
    await user.click(screen.getByTestId('add-to-cart'))

    await waitFor(() => expect(screen.getByTestId('cart-count')).toHaveTextContent('2'))
    expect(JSON.parse(localStorage.getItem('nn_guest_cart')!)).toEqual([{ variant_id: 12, quantity: 2 }])
  })
})
