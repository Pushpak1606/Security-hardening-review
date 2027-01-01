import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { MapPin, Users, RotateCcw, BedDouble } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, Skeleton } from '@/components/ui/Primitives'
import { api } from '@/services/api'
import type { RoomType } from '@/types'
import { formatINR, todayDateInputIST } from '@/utils/format'

const ROOM_TYPES: RoomType[] = [
  'COURTYARD_ROOM',
  'HERITAGE_DELUXE',
  'ROYAL_SUITE',
  'LAKEVIEW_SUITE',
  'MAHARAJA_SUITE',
]

export function ListingsPage() {
  const { t, i18n } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()

  const city = searchParams.get('city') ?? ''
  const roomType = searchParams.get('room_type') ?? ''
  const guests = searchParams.get('guests') ?? ''
  const maxPrice = searchParams.get('max_price') ?? ''
  const checkIn = searchParams.get('check_in') ?? ''
  const checkOut = searchParams.get('check_out') ?? ''
  const sortBy = searchParams.get('sort_by') ?? 'price_asc'

  const queryFilters = useMemo(
    () => ({
      city: city || undefined,
      room_type: roomType || undefined,
      guests: guests ? Number(guests) : undefined,
      max_price: maxPrice ? Number(maxPrice) : undefined,
      check_in: checkIn && checkOut ? checkIn : undefined,
      check_out: checkIn && checkOut ? checkOut : undefined,
      sort_by: sortBy,
    }),
    [city, roomType, guests, maxPrice, checkIn, checkOut, sortBy],
  )

  const { data: cities = [] } = useQuery({ queryKey: ['cities'], queryFn: api.getCities })
  const {
    data: rooms = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['rooms', queryFilters],
    queryFn: () => api.getRooms(queryFilters),
  })

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    setSearchParams(next)
  }

  const resetFilters = () => setSearchParams({})

  const detailSearch = checkIn && checkOut ? `?check_in=${checkIn}&check_out=${checkOut}&guests=${guests || 2}` : ''

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 border-b border-ivory-border pb-6">
        <h1 className="font-serif text-4xl font-semibold text-emerald-heritage">{t('listings.title')}</h1>
        <p className="mt-2 text-sm text-charcoal-muted">{t('listings.subtitle')}</p>
      </div>

      {/* Filters bar */}
      <Card className="mb-8 p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label htmlFor="filter-city" className="heritage-label">
              {t('listings.city')}
            </label>
            <select
              id="filter-city"
              value={city}
              onChange={(e) => updateParam('city', e.target.value)}
              className="heritage-input"
            >
              <option value="">{t('search.allCities')}</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="filter-type" className="heritage-label">
              {t('listings.roomType')}
            </label>
            <select
              id="filter-type"
              value={roomType}
              onChange={(e) => updateParam('room_type', e.target.value)}
              className="heritage-input"
            >
              <option value="">{t('listings.allTypes')}</option>
              {ROOM_TYPES.map((rt) => (
                <option key={rt} value={rt}>
                  {t(`roomType.${rt}`)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="filter-guests" className="heritage-label">
              {t('listings.minGuests')}
            </label>
            <select
              id="filter-guests"
              value={guests}
              onChange={(e) => updateParam('guests', e.target.value)}
              className="heritage-input"
            >
              <option value="">—</option>
              {[1, 2, 3, 4].map((g) => (
                <option key={g} value={g}>
                  {g}+
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="filter-price" className="heritage-label">
              {t('listings.maxPrice')}
            </label>
            <select
              id="filter-price"
              value={maxPrice}
              onChange={(e) => updateParam('max_price', e.target.value)}
              className="heritage-input"
            >
              <option value="">{t('listings.anyPrice')}</option>
              <option value="10000">₹10,000</option>
              <option value="15000">₹15,000</option>
              <option value="20000">₹20,000</option>
              <option value="30000">₹30,000</option>
            </select>
          </div>
          <div>
            <label htmlFor="filter-checkin" className="heritage-label">
              {t('search.checkIn')}
            </label>
            <input
              id="filter-checkin"
              type="date"
              min={todayDateInputIST()}
              value={checkIn}
              onChange={(e) => updateParam('check_in', e.target.value)}
              className="heritage-input"
            />
          </div>
          <div>
            <label htmlFor="filter-checkout" className="heritage-label">
              {t('search.checkOut')}
            </label>
            <input
              id="filter-checkout"
              type="date"
              min={checkIn || todayDateInputIST()}
              value={checkOut}
              onChange={(e) => updateParam('check_out', e.target.value)}
              className="heritage-input"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ivory-border pt-4">
          <div className="text-sm font-medium text-charcoal-muted">
            {t('listings.resultsCount', { count: rooms.length })}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label={t('listings.sortBy')}
              value={sortBy}
              onChange={(e) => updateParam('sort_by', e.target.value)}
              className="heritage-input w-auto py-1.5"
            >
              <option value="price_asc">{t('listings.sortPriceAsc')}</option>
              <option value="price_desc">{t('listings.sortPriceDesc')}</option>
              <option value="capacity_desc">{t('listings.sortCapacityDesc')}</option>
              <option value="name_asc">{t('listings.sortNameAsc')}</option>
            </select>
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              {t('listings.resetFilters')}
            </Button>
          </div>
        </div>
      </Card>

      {isLoading && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-96 w-full" />
          ))}
        </div>
      )}

      {isError && (
        <Card className="p-8 text-center">
          <p className="text-sm font-medium text-[#8B2635]">{t('listings.errorTitle')}</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => void refetch()}>
            {t('listings.retry')}
          </Button>
        </Card>
      )}

      {!isLoading && !isError && rooms.length === 0 && (
        <Card className="p-12 text-center">
          <BedDouble className="mx-auto mb-3 h-10 w-10 text-gold-antique" />
          <h2 className="font-serif text-2xl font-semibold text-emerald-heritage">
            {t('listings.emptyTitle')}
          </h2>
          <p className="mt-2 text-sm text-charcoal-muted">{t('listings.emptyBody')}</p>
          <Button variant="outline" size="sm" className="mt-5" onClick={resetFilters}>
            {t('listings.resetFilters')}
          </Button>
        </Card>
      )}

      {!isLoading && !isError && rooms.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => (
            <Card key={room.id} className="flex flex-col overflow-hidden">
              <div className="relative aspect-[16/10] overflow-hidden bg-ivory-surface">
                <img
                  src={room.image_url}
                  alt={room.room_name}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
                {room.available_for_dates !== null && (
                  <div className="absolute right-3 top-3">
                    <Badge tone={room.available_for_dates ? 'emerald' : 'danger'}>
                      {room.available_for_dates ? t('listings.available') : t('listings.unavailable')}
                    </Badge>
                  </div>
                )}
              </div>
              <div className="flex flex-1 flex-col p-5">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-gold-antique">
                    <MapPin className="h-3.5 w-3.5" />
                    {room.hotel.city}
                  </span>
                  <Badge tone="neutral">{t(`roomType.${room.room_type}`)}</Badge>
                </div>
                <h2 className="font-serif text-2xl font-semibold text-emerald-heritage">
                  {room.room_name}
                </h2>
                <p className="text-xs font-medium text-charcoal-muted">
                  {room.hotel.name} · {t('listings.roomNumber', { number: room.room_number })}
                </p>
                <p className="mt-2.5 flex-1 text-sm text-charcoal-muted line-clamp-2">{room.description}</p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {room.amenities.slice(0, 3).map((amenity) => (
                    <span
                      key={amenity}
                      className="rounded-sm bg-ivory-surface px-2 py-0.5 text-[11px] text-charcoal-muted"
                    >
                      {amenity}
                    </span>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-ivory-border pt-4">
                  <div>
                    <div className="font-serif text-2xl font-semibold text-emerald-heritage">
                      {formatINR(room.price_per_night, i18n.language)}
                    </div>
                    <div className="flex items-center gap-1 text-xs text-charcoal-muted">
                      <span>{t('listings.perNight')}</span>
                      <span>·</span>
                      <Users className="h-3 w-3" />
                      <span>{t('listings.upToGuests', { count: room.capacity })}</span>
                    </div>
                  </div>
                  <Link to={`/rooms/${room.id}${detailSearch}`}>
                    <Button size="sm">{t('listings.viewDetails')}</Button>
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
