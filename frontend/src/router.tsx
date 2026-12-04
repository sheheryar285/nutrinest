/** Every URL in the app and the page component it shows. */
import { createBrowserRouter } from 'react-router'
import type { RouteObject } from 'react-router'

import { AdminLayout } from '@/admin/AdminLayout'
import { DashboardPage } from '@/admin/DashboardPage'
import { CategoriesAdminPage, CouponsAdminPage, CustomersAdminPage, InventoryAdminPage } from '@/admin/ManageAdmin'
import { OrderAdminDetailPage, OrdersAdminPage } from '@/admin/OrdersAdmin'
import { ProductFormPage, ProductsAdminPage } from '@/admin/ProductsAdmin'
import { RequireAuth, StoreLayout } from '@/layouts/StoreLayout'
import { AccountLayout, AddressesPage, OrderDetailPage, OrdersPage, ProfilePage } from '@/pages/account/AccountPages'
import { LoginPage, RegisterPage } from '@/pages/AuthPages'
import { CartPage } from '@/pages/CartPage'
import { CheckoutPage } from '@/pages/CheckoutPage'
import { HomePage } from '@/pages/HomePage'
import { InfoPage, NotFoundPage } from '@/pages/InfoPages'
import { OrderConfirmationPage } from '@/pages/OrderConfirmationPage'
import { ProductPage } from '@/pages/ProductPage'
import { ShopPage } from '@/pages/ShopPage'

export const routes: RouteObject[] = [
  {
    element: <StoreLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'shop', element: <ShopPage /> },
      { path: 'shop/:category', element: <ShopPage /> },
      { path: 'offers', element: <ShopPage offers /> },
      { path: 'product/:slug', element: <ProductPage /> },
      { path: 'cart', element: <CartPage /> },
      { path: 'checkout', element: <CheckoutPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'pages/:slug', element: <InfoPage /> },
      {
        path: 'order-confirmation/:orderNumber',
        element: <RequireAuth><OrderConfirmationPage /></RequireAuth>,
      },
      {
        path: 'account',
        element: <RequireAuth><AccountLayout /></RequireAuth>,
        children: [
          { index: true, element: <ProfilePage /> },
          { path: 'orders', element: <OrdersPage /> },
          { path: 'orders/:orderNumber', element: <OrderDetailPage /> },
          { path: 'addresses', element: <AddressesPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: 'admin',
    element: <RequireAuth admin><AdminLayout /></RequireAuth>,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'orders', element: <OrdersAdminPage /> },
      { path: 'orders/:id', element: <OrderAdminDetailPage /> },
      { path: 'products', element: <ProductsAdminPage /> },
      { path: 'products/new', element: <ProductFormPage /> },
      { path: 'products/:id', element: <ProductFormPage /> },
      { path: 'categories', element: <CategoriesAdminPage /> },
      { path: 'inventory', element: <InventoryAdminPage /> },
      { path: 'customers', element: <CustomersAdminPage /> },
      { path: 'coupons', element: <CouponsAdminPage /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
