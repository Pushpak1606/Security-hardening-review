import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from '@/hooks/AuthContext'
import { ToastProvider } from '@/hooks/ToastContext'
import { AdminLayout } from '@/layouts/AdminLayout'
import { PublicLayout } from '@/layouts/PublicLayout'
import { LoginPage, RegisterPage } from '@/pages/AuthPages'
import { CustomerDashboardPage } from '@/pages/CustomerDashboardPage'
import { HomePage } from '@/pages/HomePage'
import { ListingsPage } from '@/pages/ListingsPage'
import { RoomDetailPage } from '@/pages/RoomDetailPage'
import { AdminAuditPage } from '@/pages/admin/AdminAuditPage'
import { AdminBookingsPage } from '@/pages/admin/AdminBookingsPage'
import { AdminHealthPage } from '@/pages/admin/AdminHealthPage'
import { AdminHotelsPage } from '@/pages/admin/AdminHotelsPage'
import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage'
import { AdminRoomsPage } from '@/pages/admin/AdminRoomsPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/hotels" element={<ListingsPage />} />
        <Route path="/rooms/:roomId" element={<RoomDetailPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/dashboard" element={<CustomerDashboardPage />} />
      </Route>

      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminOverviewPage />} />
        <Route path="hotels" element={<AdminHotelsPage />} />
        <Route path="rooms" element={<AdminRoomsPage />} />
        <Route path="bookings" element={<AdminBookingsPage />} />
        <Route path="audit" element={<AdminAuditPage />} />
        <Route path="health" element={<AdminHealthPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
