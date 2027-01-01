import i18n from '@/i18n'
import type {
  AdminMetricsResponse,
  AdminStats,
  AuditLog,
  AuthSessionResponse,
  AvailabilityResponse,
  Booking,
  BookingStatus,
  HotelSummary,
  LocaleCode,
  PaymentStatus,
  Room,
  RoomType,
  User,
} from '@/types'

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''

export class ApiError extends Error {
  status: number
  code: string
  requestId?: string

  constructor(message: string, status: number, code = 'api_error', requestId?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.requestId = requestId
  }
}

function readCookie(name: string): string | null {
  const prefix = `${name}=`
  const parts = document.cookie.split(';')
  for (const part of parts) {
    const trimmed = part.trim()
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length))
    }
  }
  return null
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase()
  const headers = new Headers(options.headers)

  headers.set('Accept-Language', i18n.language || 'en')
  if (options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = readCookie('hotelshield_csrf')
    if (csrf) {
      headers.set('X-CSRF-Token', csrf)
    }
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    method,
    headers,
    credentials: 'include', // Sends HttpOnly session cookie automatically
  })

  if (!response.ok) {
    let message = i18n.t('common.error')
    let code = 'api_error'
    let requestId: string | undefined
    try {
      const data = (await response.json()) as {
        error?: { message?: string; code?: string; request_id?: string }
      }
      if (data?.error?.message) message = data.error.message
      if (data?.error?.code) code = data.error.code
      if (data?.error?.request_id) requestId = data.error.request_id
    } catch {
      // Keep safe generic fallback
    }
    throw new ApiError(message, response.status, code, requestId)
  }

  return (await response.json()) as T
}

export const api = {
  // Public catalog
  getCities: () => apiFetch<string[]>('/api/v1/cities'),
  getHotels: (city?: string) => {
    const qs = city ? `?city=${encodeURIComponent(city)}` : ''
    return apiFetch<HotelSummary[]>(`/api/v1/hotels${qs}`)
  },
  getRooms: (params: Record<string, string | number | undefined>) => {
    const search = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') {
        search.set(key, String(value))
      }
    }
    const qs = search.toString()
    return apiFetch<Room[]>(`/api/v1/rooms${qs ? `?${qs}` : ''}`)
  },
  getRoom: (roomId: number) => apiFetch<Room>(`/api/v1/rooms/${roomId}`),
  checkAvailability: (roomId: number, checkIn: string, checkOut: string, guests: number) =>
    apiFetch<AvailabilityResponse>(
      `/api/v1/rooms/${roomId}/availability?check_in=${encodeURIComponent(checkIn)}&check_out=${encodeURIComponent(checkOut)}&guests=${guests}`,
    ),

  // Auth & profile
  register: (payload: {
    full_name: string
    email: string
    password: string
    preferred_language: LocaleCode
  }) => apiFetch<AuthSessionResponse>('/api/v1/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload: { email: string; password: string }) =>
    apiFetch<AuthSessionResponse>('/api/v1/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => apiFetch<{ message: string }>('/api/v1/auth/logout', { method: 'POST' }),
  me: () => apiFetch<User>('/api/v1/auth/me'),
  updateProfile: (payload: { full_name: string; preferred_language: LocaleCode }) =>
    apiFetch<User>('/api/v1/auth/me', { method: 'PATCH', body: JSON.stringify(payload) }),
  changePassword: (payload: { current_password: string; new_password: string }) =>
    apiFetch<{ message: string }>('/api/v1/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Customer bookings
  getMyBookings: () => apiFetch<Booking[]>('/api/v1/bookings'),
  createBooking: (payload: {
    room_id: number
    check_in: string
    check_out: string
    number_of_guests: number
    payment_method: 'PAY_AT_HOTEL' | 'DEMO_PAID'
    special_requests?: string
  }) => apiFetch<Booking>('/api/v1/bookings', { method: 'POST', body: JSON.stringify(payload) }),
  cancelBooking: (bookingId: number) =>
    apiFetch<Booking>(`/api/v1/bookings/${bookingId}/cancel`, { method: 'POST' }),

  // Admin
  adminStats: () => apiFetch<AdminStats>('/api/v1/admin/stats'),
  adminHotels: () => apiFetch<HotelSummary[]>('/api/v1/admin/hotels'),
  adminCreateHotel: (payload: {
    slug: string
    name: string
    city: string
    state: string
    address: string
    description: string
    image_url: string
    amenities: string[]
  }) => apiFetch<HotelSummary>('/api/v1/admin/hotels', { method: 'POST', body: JSON.stringify(payload) }),
  adminUpdateHotel: (hotelId: number, payload: Record<string, unknown>) =>
    apiFetch<HotelSummary>(`/api/v1/admin/hotels/${hotelId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminRooms: (hotelId?: number) => {
    const qs = hotelId ? `?hotel_id=${hotelId}` : ''
    return apiFetch<Room[]>(`/api/v1/admin/rooms${qs}`)
  },
  adminCreateRoom: (payload: {
    hotel_id: number
    room_number: string
    room_name: string
    room_type: RoomType
    capacity: number
    price_per_night: number
    description: string
    image_url: string
    amenities: string[]
  }) => apiFetch<Room>('/api/v1/admin/rooms', { method: 'POST', body: JSON.stringify(payload) }),
  adminUpdateRoom: (roomId: number, payload: Record<string, unknown>) =>
    apiFetch<Room>(`/api/v1/admin/rooms/${roomId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminBookings: (bookingStatus?: BookingStatus) => {
    const qs = bookingStatus ? `?booking_status=${encodeURIComponent(bookingStatus)}` : ''
    return apiFetch<Booking[]>(`/api/v1/admin/bookings${qs}`)
  },
  adminUpdateBookingStatus: (
    bookingId: number,
    payload: { booking_status: BookingStatus; payment_status?: PaymentStatus },
  ) =>
    apiFetch<Booking>(`/api/v1/admin/bookings/${bookingId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminAuditLogs: (action?: string) => {
    const qs = action ? `?action=${encodeURIComponent(action)}` : ''
    return apiFetch<AuditLog[]>(`/api/v1/admin/audit-logs${qs}`)
  },
  adminMetrics: () => apiFetch<AdminMetricsResponse>('/api/v1/admin/metrics'),
}
