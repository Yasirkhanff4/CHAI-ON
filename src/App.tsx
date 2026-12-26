import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { RequireAdmin } from '@/components/admin/RouteGuards'
import { ScrollToTop } from '@/components/layout/ScrollToTop'
import { SiteLayout } from '@/components/layout/SiteLayout'
import { CART_STORAGE_KEY } from '@/lib/cart'
import { CartProvider } from '@/context/CartProvider'
import { CatalogProvider } from '@/context/CatalogProvider'
import { SettingsProvider } from '@/context/SettingsProvider'
import { CartPage } from '@/pages/CartPage'
import { ContactPage } from '@/pages/ContactPage'
import { HomePage } from '@/pages/HomePage'
import { MenuPage } from '@/pages/MenuPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

const AdminLayout = lazy(() => import('@/components/admin/AdminLayout').then(m => ({ default: m.AdminLayout })))
const AuthProvider = lazy(() => import('@/context/AuthProvider').then(m => ({ default: m.AuthProvider })))
const CheckoutPage = lazy(() => import('@/pages/CheckoutPage').then(m => ({ default: m.CheckoutPage })))
const ForgotPasswordPage = lazy(() => import('@/pages/ForgotPasswordPage').then(m => ({ default: m.ForgotPasswordPage })))
const OrderConfirmationPage = lazy(() => import('@/pages/OrderConfirmationPage').then(m => ({ default: m.OrderConfirmationPage })))
const TrackOrderPage = lazy(() => import('@/pages/TrackOrderPage').then(m => ({ default: m.TrackOrderPage })))
const AdminDashboardPage = lazy(() => import('@/pages/admin/AdminDashboardPage').then(m => ({ default: m.AdminDashboardPage })))
const AdminDeliveryPage = lazy(() => import('@/pages/admin/AdminDeliveryPage').then(m => ({ default: m.AdminDeliveryPage })))
const AdminLoginPage = lazy(() => import('@/pages/admin/AdminLoginPage').then(m => ({ default: m.AdminLoginPage })))
const AdminOrderDetailPage = lazy(() => import('@/pages/admin/AdminOrderDetailPage').then(m => ({ default: m.AdminOrderDetailPage })))
const AdminOrdersPage = lazy(() => import('@/pages/admin/AdminOrdersPage').then(m => ({ default: m.AdminOrdersPage })))
const AdminProductsPage = lazy(() => import('@/pages/admin/AdminProductsPage').then(m => ({ default: m.AdminProductsPage })))
const AdminSettingsPage = lazy(() => import('@/pages/admin/AdminSettingsPage').then(m => ({ default: m.AdminSettingsPage })))

function Session() {
  return <AuthProvider><Outlet /></AuthProvider>
}

export default function App() {
  return <BrowserRouter><Storefront /></BrowserRouter>
}

function Storefront() {
  const { pathname } = useLocation()
  // A first-time visitor only needs live data near the menu preview. Keep
  // listeners alive after first use, including on back navigation.
  const [started, setStarted] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY)
      return !['/', '/cart', '/checkout'].includes(pathname) || Boolean(saved && saved !== '[]')
    } catch {
      return true
    }
  })
  useEffect(() => {
    if (started) return
    if (pathname === '/cart' || pathname === '/checkout') return
    const preview = document.getElementById('menu-preview')
    const start = () => setStarted(true)
    if (pathname !== '/' || !preview || !('IntersectionObserver' in window)) {
      start()
      return
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) start()
    }, { rootMargin: '200px' })
    observer.observe(preview)
    return () => observer.disconnect()
  }, [started, pathname])

  const enabled = started || !['/', '/cart', '/checkout'].includes(pathname)
  return (
    <SettingsProvider enabled={enabled}>
      <CatalogProvider enabled={enabled}>
        <CartProvider>
          <ScrollToTop />
          <Suspense fallback={<p role="status" className="p-6 text-center">Loading…</p>}>
            <Routes>
              {/* Customer website */}
              <Route element={<SiteLayout />}>
                <Route index element={<HomePage />} />
                <Route path="contact" element={<ContactPage />} />
                <Route path="menu" element={<MenuPage />} />
                <Route path="cart" element={<CartPage />} />
                <Route path="checkout" element={<CheckoutPage />} />
                <Route element={<Session />}>
                  <Route
                    path="order-confirmation/:orderNumber"
                    element={<OrderConfirmationPage />}
                  />
                  <Route path="forgot-password" element={<ForgotPasswordPage />} />
                </Route>
                <Route path="track" element={<TrackOrderPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>

              {/* Staff panel: separate shell, protected by claims-checked auth */}
              <Route element={<Session />}>
                <Route path="admin/login" element={<AdminLoginPage />} />
                <Route path="admin" element={<AdminLayout />}>
                  <Route
                    index
                    element={
                      <RequireAdmin>
                        <AdminDashboardPage />
                      </RequireAdmin>
                    }
                  />
                  <Route path="orders" element={<AdminOrdersPage />} />
                  <Route path="orders/:orderNumber" element={<AdminOrderDetailPage />} />
                  <Route path="delivery" element={<AdminDeliveryPage />} />
                  <Route
                    path="products"
                    element={
                      <RequireAdmin>
                        <AdminProductsPage />
                      </RequireAdmin>
                    }
                  />
                  <Route
                    path="settings"
                    element={
                      <RequireAdmin>
                        <AdminSettingsPage />
                      </RequireAdmin>
                    }
                  />
                </Route>
              </Route>
            </Routes>
          </Suspense>
        </CartProvider>
      </CatalogProvider>
    </SettingsProvider>
  )
}
