export type LocaleCode = 'en' | 'hi' | 'gu'
export type UserRole = 'CUSTOMER' | 'ADMIN'
export type RoomType =
  | 'HERITAGE_DELUXE'
  | 'COURTYARD_ROOM'
  | 'ROYAL_SUITE'
  | 'LAKEVIEW_SUITE'
  | 'MAHARAJA_SUITE'
export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED'
export type PaymentStatus = 'PAY_AT_HOTEL' | 'DEMO_PAID' | 'REFUND_PENDING' | 'VOID'

export interface User {
  id: number
  full_name: string
  email: string
  role: UserRole
  preferred_language: LocaleCode
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface AuthSessionResponse {
  message: string
  user: User
  csrf_token: string
  expires_at: string
}

export interface HotelSummary {
  id: number
  slug: string
  name: string
  city: string
  state: string
  address: string
  description: string
  image_url: string
  amenities: string[]
  is_active: boolean
  room_count: number
  starting_price: string | null
}

export interface HotelBrief {
  id: number
  slug: string
  name: string
  city: string
  state: string
  address: string
  image_url: string
}

export interface Room {
  id: number
  hotel_id: number
  room_number: string
  room_name: string
  room_type: RoomType
  capacity: number
  price_per_night: string
  description: string
  image_url: string
  amenities: string[]
  is_active: boolean
  hotel: HotelBrief
  available_for_dates: boolean | null
}

export interface AvailabilityResponse {
  room_id: number
  check_in: string
  check_out: string
  guests: number
  nights: number
  available: boolean
  nightly_rate: string
  subtotal: string
  taxes_and_fees: string
  total_amount: string
  currency: string
  reason_key: string | null
}

export interface Booking {
  id: number
  booking_reference: string
  user_id: number
  room_id: number
  check_in: string
  check_out: string
  nights: number
  number_of_guests: number
  nightly_rate: string
  total_amount: string
  booking_status: BookingStatus
  payment_status: PaymentStatus
  special_requests: string | null
  created_at: string
  updated_at: string
  room_name: string
  room_number: string
  room_type: RoomType
  room_image_url: string
  hotel_id: number
  hotel_name: string
  hotel_city: string
  guest_name: string | null
  guest_email: string | null
}

export interface AuditLog {
  id: number
  actor_id: number | null
  action: string
  resource_type: string
  resource_id: string | null
  event_timestamp: string
  outcome: string
  request_id: string
  details: Record<string, unknown> | null
}

export interface AdminStats {
  total_hotels: number
  total_rooms: number
  active_rooms: number
  available_rooms_today: number
  occupied_rooms_today: number
  total_bookings: number
  total_customers: number
  confirmed_revenue_inr: string
  booking_status_counts: Record<string, number>
  recent_bookings: Booking[]
}

export interface AdminMetricsResponse {
  timestamp: string
  version: string
  environment: string
  database_status: string
  metrics: {
    scope: string
    uptime_seconds: number
    total_requests: number
    error_requests: number
    error_rate_percent: number
    average_response_time_ms: number
    status_buckets: Record<string, number>
  }
}
