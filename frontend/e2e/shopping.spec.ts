import { expect, test } from '@playwright/test'

const unique = Date.now()
const shopper = {
  name: 'E2E Shopper',
  email: `e2e.shopper.${unique}@example.com`,
  password: 'E2eShopper123',
}

test('a guest browses, adds to cart, signs up and places a Cash on Delivery order', async ({ page }) => {
  // Browse: search from the header.
  await page.goto('/')
  await page.getByPlaceholder('Search almonds, ajwa dates, gift boxes…').fill('mamra')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/shop\?q=mamra/)
  await page.getByTestId('product-card').first().getByRole('link').last().click()

  // Product page: pick the 500g size and check the price follows the selection.
  await expect(page).toHaveURL(/\/product\//)
  const sizes = page.getByRole('radiogroup', { name: 'Package size' }).first()
  const firstPrice = await page.getByTestId('product-price').innerText()
  const enabledSizes = sizes.locator('[role="radio"]:not([disabled])')
  await enabledSizes.nth(1).click()
  await expect(page.getByTestId('product-price')).not.toHaveText(firstPrice)
  await page.getByTestId('add-to-cart').click()
  await expect(page.getByTestId('cart-count')).toHaveText('1')

  // Cart: totals come from the server.
  await page.goto('/cart')
  await expect(page.getByTestId('cart-line')).toHaveCount(1)
  const cartTotal = await page.getByTestId('summary-total').innerText()
  expect(cartTotal).toMatch(/^Rs [\d,]+$/)

  // Checkout requires an account; sign up from the login page.
  await page.goto('/checkout')
  await expect(page).toHaveURL(/\/login/)
  await page.getByRole('link', { name: 'Create an account' }).click()
  await page.getByLabel('Full name').fill(shopper.name)
  await page.getByLabel('Email', { exact: true }).fill(shopper.email)
  await page.getByLabel('Password', { exact: true }).fill(shopper.password)
  await page.getByLabel('Confirm password').fill(shopper.password)
  await page.getByRole('button', { name: 'Create account' }).click()

  // Back at checkout, with the guest cart merged into the new account.
  await expect(page).toHaveURL(/\/checkout/)
  await expect(page.getByTestId('cart-count')).toHaveText('1')
  await expect(page.getByLabel('Full name')).toHaveValue(shopper.name)
  await expect(page.getByTestId('summary-total')).toHaveText(cartTotal)

  // Validation: an invalid phone is rejected in the browser.
  await page.getByLabel('Mobile number').fill('12345')
  await page.getByTestId('place-order').click()
  await expect(page.getByText('Enter a valid Pakistani mobile number, e.g. 0300 1234567')).toBeVisible()

  await page.getByLabel('Mobile number').fill('0300 1234567')
  await page.getByLabel('Street address').fill('House 12, Street 4, Gulberg III')
  await page.getByLabel('City').fill('Lahore')
  await expect(page.getByText('Cash on Delivery').first()).toBeVisible()
  await page.getByTestId('place-order').click()

  // Confirmation, then the order appears in the account.
  await expect(page).toHaveURL(/\/order-confirmation\/NN-\d{6}-/)
  const orderNumber = await page.getByTestId('order-number').innerText()
  await expect(page.getByTestId('cart-count')).toHaveText('0')

  await page.goto('/account/orders')
  await expect(page.getByText(orderNumber)).toBeVisible()
  await page.getByText(orderNumber).click()
  await expect(page.getByRole('heading', { name: `Order ${orderNumber}` })).toBeVisible()
  await expect(page.getByText(cartTotal).first()).toBeVisible()
})

test('customers cannot reach the admin area, admins can', async ({ page, request }) => {
  // A customer is redirected away from /admin in the browser...
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('ayesha.khan@example.com')
  await page.getByLabel('Password', { exact: true }).fill('Customer@123')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/')
  await page.goto('/admin')
  await expect(page).toHaveURL('/')

  // ...and, more importantly, the API itself refuses them.
  const token = await page.evaluate(() => localStorage.getItem('nn_token'))
  const forbidden = await request.get('/api/admin/stats', { headers: { Authorization: `Bearer ${token}` } })
  expect(forbidden.status()).toBe(403)
  const anonymous = await request.get('/api/admin/stats')
  expect(anonymous.status()).toBe(401)

  // An admin signing in lands on the dashboard with live figures.
  await page.evaluate(() => localStorage.clear())
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@nutrinest.pk')
  await page.getByLabel('Password', { exact: true }).fill('Admin@12345')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(page.getByText('Total sales')).toBeVisible()
})
