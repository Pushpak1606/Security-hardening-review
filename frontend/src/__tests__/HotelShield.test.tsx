import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import en from '@/locales/en.json'
import hi from '@/locales/hi.json'
import gu from '@/locales/gu.json'
import i18n from '@/i18n'
import { AuthProvider } from '@/hooks/AuthContext'
import { ToastProvider } from '@/hooks/ToastContext'
import { LanguageSelector } from '@/components/LanguageSelector'
import { LoginPage, RegisterPage } from '@/pages/AuthPages'
import { ListingsPage } from '@/pages/ListingsPage'
import { AdminLayout } from '@/layouts/AdminLayout'
import { api } from '@/services/api'

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = []
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, path))
    } else {
      keys.push(path)
    }
  }
  return keys.sort()
}

function renderWithProviders(ui: React.ReactElement, initialEntries: string[] = ['/']) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={initialEntries}>
        <ToastProvider>
          <AuthProvider>{ui}</AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('HotelShield Frontend', () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    await i18n.changeLanguage('en')
    vi.spyOn(api, 'me').mockRejectedValue({ status: 401 })
  })

  it('has 100% translation key parity across EN, HI, and GU catalogs', () => {
    const enKeys = flattenKeys(en)
    const hiKeys = flattenKeys(hi)
    const guKeys = flattenKeys(gu)
    expect(hiKeys).toEqual(enKeys)
    expect(guKeys).toEqual(enKeys)
  })

  it('renders login form and validates required fields', async () => {
    const user = userEvent.setup()
    renderWithProviders(<LoginPage />, ['/login'])

    expect(await screen.findByRole('heading', { name: /Welcome Back/i })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Sign In/i }))
    expect(await screen.findByText(/valid email address/i)).toBeInTheDocument()
  })

  it('validates registration password policy', async () => {
    const user = userEvent.setup()
    renderWithProviders(<RegisterPage />, ['/register'])

    await user.type(screen.getByLabelText(/Full Name/i), 'Priya Patel')
    await user.type(screen.getByLabelText(/Email Address/i), 'priya@example.com')
    await user.type(screen.getByLabelText(/^Password$/i), 'short')
    await user.type(screen.getByLabelText(/Confirm Password/i), 'short')
    await user.click(screen.getByRole('button', { name: /Create Account/i }))

    expect(await screen.findByText(/12–128 characters/i)).toBeInTheDocument()
  })

  it('loads and displays room listings from API', async () => {
    vi.spyOn(api, 'getCities').mockResolvedValue(['Udaipur'])
    vi.spyOn(api, 'getRooms').mockResolvedValue([
      {
        id: 1,
        hotel_id: 1,
        room_number: '101',
        room_name: 'Pichola Courtyard Room',
        room_type: 'COURTYARD_ROOM',
        capacity: 2,
        price_per_night: '9500.00',
        description: 'Restored heritage room overlooking the marble courtyard.',
        image_url: '/images/room-courtyard.jpg',
        amenities: ['King Bed', 'Wi-Fi'],
        is_active: true,
        available_for_dates: true,
        hotel: {
          id: 1,
          slug: 'lake-palace-haveli-udaipur',
          name: 'Lake Palace Haveli',
          city: 'Udaipur',
          state: 'Rajasthan',
          address: '14 Pichola Promenade',
          image_url: '/images/hotel-udaipur.jpg',
        },
      },
    ])

    renderWithProviders(<ListingsPage />, ['/hotels'])
    expect(await screen.findByText('Pichola Courtyard Room')).toBeInTheDocument()
    expect(screen.getByText(/Lake Palace Haveli/i)).toBeInTheDocument()
  })

  it('blocks non-admin customers from accessing AdminLayout', async () => {
    vi.spyOn(api, 'me').mockResolvedValue({
      id: 2,
      full_name: 'Customer User',
      email: 'customer@example.com',
      role: 'CUSTOMER',
      preferred_language: 'en',
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })

    renderWithProviders(
      <Routes>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<div>Secret Admin Content</div>} />
        </Route>
      </Routes>,
      ['/admin'],
    )

    expect(await screen.findByText(/Administrator Access Required/i)).toBeInTheDocument()
    expect(screen.queryByText('Secret Admin Content')).not.toBeInTheDocument()
  })

  it('switches UI language dynamically across EN, HI, and GU', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <div>
        <LanguageSelector />
        <LoginPage />
      </div>,
    )

    const select = screen.getByLabelText(/Language/i)
    await user.selectOptions(select, 'hi')
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /पुनः स्वागत है/i })).toBeInTheDocument()
    })

    await user.selectOptions(select, 'gu')
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /ફરી સ્વાગત છે/i })).toBeInTheDocument()
    })
  })
})
