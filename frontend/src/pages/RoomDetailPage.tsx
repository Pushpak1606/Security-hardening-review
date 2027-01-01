import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowLeft, CalendarCheck, CheckCircle2, MapPin, ShieldCheck, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, Skeleton } from '@/components/ui/Primitives'
import { useAuth } from '@/hooks/AuthContext'
import { useToast } from '@/hooks/ToastContext'
import { api, ApiError } from '@/services/api'
import { addDaysToDateInput, formatINR, todayDateInputIST } from '@/utils/format'

export function RoomDetailPage() {
  const { roomId } = useParams<{ roomId: string }>()
  const id = Number(roomId)
  const [searchParams] = useSearchParams()
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const today = todayDateInputIST()
  const [checkIn, setCheckIn] = useState(searchParams.get('check_in') || addDaysToDateInput(today, 2))
  const [checkOut, setCheckOut] = useState(searchParams.get('check_out') || addDaysToDateInput(today, 4))
  const [guests, setGuests] = useState(Number(searchParams.get('guests') || 2))
  const [paymentMethod, setPaymentMethod] = useState<'PAY_AT_HOTEL' | 'DEMO_PAID'>('PAY_AT_HOTEL')
  const [specialRequests, setSpecialRequests] = useState('')
  const [activeImage, setActiveImage] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const { data: room, isLoading, isError } = useQuery({
    queryKey: ['room', id],
    queryFn: () => api.getRoom(id),
    enabled: Number.isFinite(id) && id > 0,
  })

  const validDates = checkIn >= today && checkOut > checkIn

  const { data: availability, isFetching: checkingAvailability } = useQuery({
    queryKey: ['availability', id, checkIn, checkOut, guests],
    queryFn: () => api.checkAvailability(id, checkIn, checkOut, guests),
    enabled: Boolean(room) && validDates && guests >= 1,
  })

  const bookMutation = useMutation({
    mutationFn: () =>
      api.createBooking({
        room_id: id,
        check_in: checkIn,
        check_out: checkOut,
        number_of_guests: guests,
        payment_method: paymentMethod,
        special_requests: specialRequests.trim() || undefined,
      }),
    onSuccess: (booking) => {
      toast.showSuccess(t('roomDetail.bookingSuccess', { ref: booking.booking_reference }))
      navigate('/dashboard')
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : t('common.error')
      setFormError(msg)
      toast.showError(msg)
    },
  })

  const handleBook = (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!room) return
    if (checkIn < today) {
      setFormError(t('roomDetail.pastCheckIn'))
      return
    }
    if (checkOut <= checkIn) {
      setFormError(t('roomDetail.invalidDates'))
      return
    }
    if (guests > room.capacity) {
      setFormError(t('roomDetail.guestsExceeded', { capacity: room.capacity }))
      return
    }
    if (!user) {
      navigate('/login', { state: { from: `/rooms/${id}` } })
      return
    }
    bookMutation.mutate()
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="mb-6 h-8 w-48" />
        <div className="grid gap-8 lg:grid-cols-3">
          <Skeleton className="h-[460px] lg:col-span-2" />
          <Skeleton className="h-[460px]" />
        </div>
      </div>
    )
  }

  if (isError || !room) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="text-sm text-[#8B2635]">{t('common.error')}</p>
        <Link to="/hotels" className="mt-4 inline-block">
          <Button variant="outline">{t('roomDetail.backToListings')}</Button>
        </Link>
      </div>
    )
  }

  const gallery = [room.image_url, room.hotel.image_url].filter(
    (img, idx, arr) => arr.indexOf(img) === idx,
  )
  const displayedImage = activeImage ?? gallery[0]

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/hotels"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-heritage hover:text-gold-antique"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('roomDetail.backToListings')}
      </Link>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Left: gallery & details */}
        <div className="space-y-6 lg:col-span-2">
          <div className="overflow-hidden rounded-sm border border-ivory-border bg-white shadow-card">
            <div className="aspect-[16/10] bg-ivory-surface">
              <img
                src={displayedImage}
                alt={t('roomDetail.galleryAlt', { name: room.room_name })}
                className="h-full w-full object-cover"
              />
            </div>
            {gallery.length > 1 && (
              <div className="flex gap-2 border-t border-ivory-border p-3">
                {gallery.map((img) => (
                  <button
                    key={img}
                    type="button"
                    onClick={() => setActiveImage(img)}
                    className={`h-16 w-24 overflow-hidden rounded-sm border-2 transition-colors ${
                      displayedImage === img ? 'border-gold-antique' : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt={room.room_name} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <Card className="p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="gold">{t(`roomType.${room.room_type}`)}</Badge>
              <Badge tone="neutral">{t('roomDetail.roomCode', { number: room.room_number })}</Badge>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-charcoal-muted">
                <Users className="h-3.5 w-3.5 text-emerald-heritage" />
                {t('roomDetail.capacity', { count: room.capacity })}
              </span>
            </div>
            <h1 className="mt-3 font-serif text-4xl font-semibold text-emerald-heritage">
              {room.room_name}
            </h1>
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-charcoal-muted">
              <MapPin className="h-4 w-4 text-gold-antique" />
              {room.hotel.name}, {room.hotel.address}
            </p>

            <h2 className="mt-6 font-serif text-2xl font-semibold text-emerald-heritage">
              {t('roomDetail.overview')}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-charcoal-muted">{room.description}</p>

            <h2 className="mt-6 font-serif text-2xl font-semibold text-emerald-heritage">
              {t('roomDetail.amenities')}
            </h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {room.amenities.map((amenity) => (
                <div key={amenity} className="flex items-center gap-2 text-sm text-charcoal">
                  <CheckCircle2 className="h-4 w-4 text-emerald-heritage" />
                  <span>{amenity}</span>
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-sm border border-gold-muted/50 bg-gold-tint/50 p-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-emerald-heritage">
                <CalendarCheck className="h-4 w-4 text-gold-antique" />
                {t('roomDetail.cancellationTitle')}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-charcoal-muted">
                {t('roomDetail.cancellationBody')}
              </p>
            </div>
          </Card>
        </div>

        {/* Right: booking panel */}
        <div>
          <Card className="sticky top-24 p-6">
            <div className="border-b border-ivory-border pb-4">
              <div className="font-serif text-3xl font-semibold text-emerald-heritage">
                {formatINR(room.price_per_night, i18n.language)}
              </div>
              <div className="text-xs text-charcoal-muted">{t('listings.perNight')}</div>
            </div>

            <form onSubmit={handleBook} className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="book-checkin" className="heritage-label">
                    {t('search.checkIn')}
                  </label>
                  <input
                    id="book-checkin"
                    type="date"
                    min={today}
                    value={checkIn}
                    onChange={(e) => {
                      const next = e.target.value
                      setCheckIn(next)
                      if (checkOut <= next) setCheckOut(addDaysToDateInput(next, 1))
                    }}
                    className="heritage-input"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="book-checkout" className="heritage-label">
                    {t('search.checkOut')}
                  </label>
                  <input
                    id="book-checkout"
                    type="date"
                    min={addDaysToDateInput(checkIn, 1)}
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="heritage-input"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="book-guests" className="heritage-label">
                  {t('search.guests')}
                </label>
                <select
                  id="book-guests"
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="heritage-input"
                >
                  {Array.from({ length: room.capacity }, (_, i) => i + 1).map((num) => (
                    <option key={num} value={num}>
                      {num === 1
                        ? t('search.guestSingular', { count: num })
                        : t('search.guestPlural', { count: num })}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="book-payment" className="heritage-label">
                  {t('roomDetail.paymentMethod')}
                </label>
                <select
                  id="book-payment"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as 'PAY_AT_HOTEL' | 'DEMO_PAID')}
                  className="heritage-input"
                >
                  <option value="PAY_AT_HOTEL">{t('roomDetail.payAtHotel')}</option>
                  <option value="DEMO_PAID">{t('roomDetail.demoPaid')}</option>
                </select>
              </div>

              <div>
                <label htmlFor="book-notes" className="heritage-label">
                  {t('roomDetail.specialRequests')}
                </label>
                <textarea
                  id="book-notes"
                  rows={2}
                  maxLength={500}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder={t('roomDetail.specialRequestsPlaceholder')}
                  className="heritage-input"
                />
              </div>

              {checkingAvailability && (
                <div className="text-xs text-charcoal-muted">{t('common.loading')}</div>
              )}

              {availability && !checkingAvailability && (
                <div className="space-y-3 rounded-sm border border-ivory-border bg-ivory p-4">
                  <Badge tone={availability.available ? 'emerald' : 'danger'}>
                    {availability.available
                      ? t('roomDetail.availableBadge')
                      : t('roomDetail.unavailableBadge')}
                  </Badge>
                  <div className="space-y-1.5 text-sm">
                    <div className="flex justify-between text-charcoal-muted">
                      <span>
                        {t('roomDetail.nightsLabel', {
                          price: formatINR(availability.nightly_rate, i18n.language),
                          nights: availability.nights,
                        })}
                      </span>
                      <span>{formatINR(availability.subtotal, i18n.language)}</span>
                    </div>
                    <div className="flex justify-between text-charcoal-muted">
                      <span>{t('roomDetail.taxesLabel')}</span>
                      <span>{formatINR(availability.taxes_and_fees, i18n.language)}</span>
                    </div>
                    <div className="flex justify-between border-t border-ivory-border pt-2 font-semibold text-emerald-heritage">
                      <span>{t('roomDetail.totalLabel')}</span>
                      <span>{formatINR(availability.total_amount, i18n.language)}</span>
                    </div>
                  </div>
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="rounded-sm border border-[#8B2635]/30 bg-[#FBECEE] px-3 py-2 text-xs text-[#8B2635]"
                >
                  {formError}
                </div>
              )}

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={
                  bookMutation.isPending ||
                  checkingAvailability ||
                  (availability !== undefined && !availability.available)
                }
              >
                {user ? t('roomDetail.confirmBooking') : t('roomDetail.signInToBook')}
              </Button>

              {!user && (
                <p className="text-center text-xs text-charcoal-muted">{t('roomDetail.signInPrompt')}</p>
              )}

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-charcoal-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-heritage" />
                {t('roomDetail.demoNotice')}
              </p>
            </form>
          </Card>
        </div>
      </div>
    </div>
  )
}
