import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Compass, Leaf, MapPin, ShieldCheck, UtensilsCrossed } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, Skeleton } from '@/components/ui/Primitives'
import { api } from '@/services/api'
import type { RoomType } from '@/types'
import { addDaysToDateInput, formatINR, todayDateInputIST } from '@/utils/format'

const FEATURED_CATEGORIES: Array<{ type: RoomType; image: string }> = [
  { type: 'COURTYARD_ROOM', image: '/images/room-courtyard.jpg' },
  { type: 'HERITAGE_DELUXE', image: '/images/hotel-jodhpur.jpg' },
  { type: 'ROYAL_SUITE', image: '/images/room-royal-suite.jpg' },
  { type: 'MAHARAJA_SUITE', image: '/images/hero-palace.jpg' },
]

export function HomePage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()

  const today = todayDateInputIST()
  const [city, setCity] = useState('')
  const [checkIn, setCheckIn] = useState(addDaysToDateInput(today, 2))
  const [checkOut, setCheckOut] = useState(addDaysToDateInput(today, 4))
  const [guests, setGuests] = useState(2)

  const { data: cities = [] } = useQuery({ queryKey: ['cities'], queryFn: api.getCities })
  const { data: hotels = [], isLoading: hotelsLoading } = useQuery({
    queryKey: ['hotels'],
    queryFn: () => api.getHotels(),
  })

  const handleSearch = (e: FormEvent) => {
    e.preventDefault()
    const params = new URLSearchParams()
    if (city) params.set('city', city)
    if (checkIn) params.set('check_in', checkIn)
    if (checkOut) params.set('check_out', checkOut)
    params.set('guests', String(guests))
    navigate(`/hotels?${params.toString()}`)
  }

  return (
    <div>
      {/* Hero section */}
      <section className="relative overflow-hidden bg-emerald-deep text-ivory">
        <img
          src="/images/hero-palace.jpg"
          alt={t('brand.name')}
          className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
        />
        <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-20 sm:px-6 sm:pb-24 sm:pt-28 lg:px-8">
          <div className="max-w-2xl">
            <Badge tone="gold" className="mb-4 bg-emerald-deep/80 text-gold-light border-gold-light/40">
              {t('hero.eyebrow')}
            </Badge>
            <h1 className="font-serif text-4xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              {t('hero.title')}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-ivory/90 sm:text-lg">
              {t('hero.subtitle')}
            </p>
            <p className="mt-3 text-xs font-medium uppercase tracking-[0.12em] text-gold-light">
              {t('hero.demoBadge')}
            </p>
          </div>

          {/* Search Bar */}
          <form
            onSubmit={handleSearch}
            className="mt-10 grid gap-3 rounded-sm border border-gold-muted/40 bg-ivory p-4 text-charcoal shadow-heritage sm:grid-cols-2 lg:grid-cols-5"
          >
            <div>
              <label htmlFor="search-city" className="heritage-label">
                {t('search.destination')}
              </label>
              <select
                id="search-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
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
              <label htmlFor="search-checkin" className="heritage-label">
                {t('search.checkIn')}
              </label>
              <input
                id="search-checkin"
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
              <label htmlFor="search-checkout" className="heritage-label">
                {t('search.checkOut')}
              </label>
              <input
                id="search-checkout"
                type="date"
                min={addDaysToDateInput(checkIn, 1)}
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="heritage-input"
                required
              />
            </div>
            <div>
              <label htmlFor="search-guests" className="heritage-label">
                {t('search.guests')}
              </label>
              <select
                id="search-guests"
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
                className="heritage-input"
              >
                {[1, 2, 3, 4].map((num) => (
                  <option key={num} value={num}>
                    {num === 1
                      ? t('search.guestSingular', { count: num })
                      : t('search.guestPlural', { count: num })}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <Button type="submit" size="lg" className="w-full">
                {t('search.searchAvailability')}
              </Button>
            </div>
          </form>
        </div>
      </section>

      {/* Featured Hotels */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-10 max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-antique">
            {t('home.featuredHotelsEyebrow')}
          </div>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-emerald-heritage sm:text-4xl">
            {t('home.featuredHotelsTitle')}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-charcoal-muted">
            {t('home.featuredHotelsSubtitle')}
          </p>
        </div>

        {hotelsLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-80 w-full" />
            ))}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {hotels.map((hotel) => (
              <Card key={hotel.id} className="group flex flex-col overflow-hidden">
                <div className="aspect-[16/10] overflow-hidden bg-ivory-surface">
                  <img
                    src={hotel.image_url}
                    alt={`${hotel.name}, ${hotel.city}`}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-gold-antique">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {hotel.city}
                      {hotel.state ? `, ${hotel.state}` : ''}
                    </span>
                  </div>
                  <h3 className="font-serif text-2xl font-semibold text-emerald-heritage">
                    {hotel.name}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-charcoal-muted line-clamp-2">
                    {hotel.description}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-ivory-border pt-4">
                    <div>
                      <div className="text-xs text-charcoal-muted">
                        {t('home.roomsCount', { count: hotel.room_count })}
                      </div>
                      {hotel.starting_price && (
                        <div className="text-sm font-semibold text-emerald-heritage">
                          {t('home.startingFrom', {
                            price: formatINR(hotel.starting_price, i18n.language),
                          })}
                        </div>
                      )}
                    </div>
                    <Link to={`/hotels?city=${encodeURIComponent(hotel.city)}`}>
                      <Button variant="outline" size="sm">
                        {t('home.exploreProperty')}
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Curated Room Categories */}
      <section className="border-y border-ivory-border bg-ivory-surface/70 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-antique">
              {t('home.categoriesEyebrow')}
            </div>
            <h2 className="mt-2 font-serif text-3xl font-semibold text-emerald-heritage sm:text-4xl">
              {t('home.categoriesTitle')}
            </h2>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURED_CATEGORIES.map((cat) => (
              <Link
                key={cat.type}
                to={`/hotels?room_type=${encodeURIComponent(cat.type)}`}
                className="group overflow-hidden rounded-sm border border-ivory-border bg-white shadow-card transition-shadow hover:shadow-heritage"
              >
                <div className="aspect-[4/3] overflow-hidden bg-ivory-surface">
                  <img
                    src={cat.image}
                    alt={t(`roomType.${cat.type}`)}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                </div>
                <div className="flex items-center justify-between p-4">
                  <span className="font-serif text-xl font-semibold text-emerald-heritage">
                    {t(`roomType.${cat.type}`)}
                  </span>
                  <span className="text-xs font-medium text-gold-antique group-hover:underline">
                    {t('home.viewCategory')}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Signature Hospitality Amenities */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-antique">
            {t('home.amenitiesEyebrow')}
          </div>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-emerald-heritage sm:text-4xl">
            {t('home.amenitiesTitle')}
          </h2>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: UtensilsCrossed, title: t('home.amenityDining'), desc: t('home.amenityDiningDesc') },
            { icon: Leaf, title: t('home.amenitySpa'), desc: t('home.amenitySpaDesc') },
            { icon: Compass, title: t('home.amenityWalks'), desc: t('home.amenityWalksDesc') },
            { icon: ShieldCheck, title: t('home.amenitySecurity'), desc: t('home.amenitySecurityDesc') },
          ].map(({ icon: Icon, title, desc }) => (
            <Card key={title} className="p-6 text-center">
              <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-sm bg-emerald-tint text-emerald-heritage">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-serif text-xl font-semibold text-emerald-heritage">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-charcoal-muted">{desc}</p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  )
}
