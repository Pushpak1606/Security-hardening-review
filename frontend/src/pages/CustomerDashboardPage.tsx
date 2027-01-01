import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, KeyRound, User as UserIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button, Card, ConfirmDialog, Modal, Skeleton, StatusBadge } from '@/components/ui/Primitives'
import { useAuth } from '@/hooks/AuthContext'
import { useToast } from '@/hooks/ToastContext'
import { PasswordChecklist } from '@/pages/AuthPages'
import { api, ApiError } from '@/services/api'
import type { Booking, LocaleCode } from '@/types'
import { formatINR, formatIndianDate } from '@/utils/format'

export function CustomerDashboardPage() {
  const { t, i18n } = useTranslation()
  const { user, loading, setUser } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()

  const [tab, setTab] = useState<'bookings' | 'profile' | 'security'>('bookings')
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null)

  const [fullName, setFullName] = useState(user?.full_name ?? '')
  const [preferredLang, setPreferredLang] = useState<LocaleCode>(user?.preferred_language ?? 'en')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [securityError, setSecurityError] = useState<string | null>(null)

  const { data: bookings = [], isLoading: bookingsLoading } = useQuery({
    queryKey: ['my-bookings'],
    queryFn: api.getMyBookings,
    enabled: Boolean(user),
  })

  const cancelMutation = useMutation({
    mutationFn: (id: number) => api.cancelBooking(id),
    onSuccess: () => {
      toast.showSuccess(t('dashboard.cancelSuccess'))
      setCancelTarget(null)
      void queryClient.invalidateQueries({ queryKey: ['my-bookings'] })
    },
    onError: (err) => toast.showError(err instanceof ApiError ? err.message : t('common.error')),
  })

  const profileMutation = useMutation({
    mutationFn: () => api.updateProfile({ full_name: fullName, preferred_language: preferredLang }),
    onSuccess: (updated) => {
      setUser(updated)
      void i18n.changeLanguage(updated.preferred_language)
      toast.showSuccess(t('dashboard.profileSaved'))
    },
    onError: (err) => toast.showError(err instanceof ApiError ? err.message : t('common.error')),
  })

  const passwordMutation = useMutation({
    mutationFn: () => api.changePassword({ current_password: currentPassword, new_password: newPassword }),
    onSuccess: () => {
      setCurrentPassword('')
      setNewPassword('')
      setSecurityError(null)
      toast.showSuccess(t('dashboard.passwordUpdated'))
    },
    onError: (err) => {
      setSecurityError(err instanceof ApiError ? err.message : t('common.error'))
    },
  })

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <Skeleton className="mb-4 h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />

  const upcoming = bookings.filter((b) =>
    ['PENDING', 'CONFIRMED', 'CHECKED_IN'].includes(b.booking_status),
  )
  const previous = bookings.filter((b) => ['COMPLETED', 'CANCELLED'].includes(b.booking_status))

  const handleProfileSubmit = (e: FormEvent) => {
    e.preventDefault()
    profileMutation.mutate()
  }

  const handlePasswordSubmit = (e: FormEvent) => {
    e.preventDefault()
    setSecurityError(null)
    passwordMutation.mutate()
  }

  const openProfileTab = () => {
    setFullName(user.full_name)
    setPreferredLang(user.preferred_language)
    setTab('profile')
  }

  const renderBookingCard = (booking: Booking, allowCancel: boolean) => (
    <Card key={booking.id} className="overflow-hidden">
      <div className="grid gap-4 p-5 sm:grid-cols-12 sm:items-center">
        <div className="aspect-[16/10] overflow-hidden rounded-sm bg-ivory-surface sm:col-span-3">
          <img
            src={booking.room_image_url}
            alt={booking.room_name}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="space-y-1 sm:col-span-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-gold-antique">
              {booking.booking_reference}
            </span>
            <StatusBadge
              status={booking.booking_status}
              label={t(`status.booking.${booking.booking_status}`)}
            />
            <StatusBadge
              status={booking.payment_status}
              label={t(`status.payment.${booking.payment_status}`)}
            />
          </div>
          <h3 className="font-serif text-2xl font-semibold text-emerald-heritage">
            {booking.room_name}
          </h3>
          <p className="text-sm text-charcoal-muted">
            {booking.hotel_name}, {booking.hotel_city}
          </p>
          <p className="text-xs text-charcoal-muted">
            {formatIndianDate(booking.check_in, i18n.language)} —{' '}
            {formatIndianDate(booking.check_out, i18n.language)} ·{' '}
            {t('dashboard.nights', { count: booking.nights })} ·{' '}
            {t('listings.upToGuests', { count: booking.number_of_guests })}
          </p>
        </div>
        <div className="flex flex-col items-start justify-between gap-3 sm:col-span-3 sm:items-end">
          <div className="font-serif text-2xl font-semibold text-emerald-heritage">
            {formatINR(booking.total_amount, i18n.language)}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setSelectedBooking(booking)}>
              {t('dashboard.viewDetails')}
            </Button>
            {allowCancel && ['PENDING', 'CONFIRMED'].includes(booking.booking_status) && (
              <Button variant="danger" size="sm" onClick={() => setCancelTarget(booking)}>
                {t('dashboard.cancel')}
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  )

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 border-b border-ivory-border pb-6">
        <h1 className="font-serif text-4xl font-semibold text-emerald-heritage">
          {t('dashboard.welcome', { name: user.full_name })}
        </h1>
        <p className="mt-1.5 text-sm text-charcoal-muted">{t('dashboard.subtitle')}</p>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-ivory-border">
        <button
          type="button"
          onClick={() => setTab('bookings')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            tab === 'bookings'
              ? 'border-emerald-heritage text-emerald-heritage'
              : 'border-transparent text-charcoal-muted hover:text-emerald-heritage'
          }`}
        >
          <CalendarDays className="h-4 w-4" />
          {t('dashboard.tabBookings')}
        </button>
        <button
          type="button"
          onClick={openProfileTab}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            tab === 'profile'
              ? 'border-emerald-heritage text-emerald-heritage'
              : 'border-transparent text-charcoal-muted hover:text-emerald-heritage'
          }`}
        >
          <UserIcon className="h-4 w-4" />
          {t('dashboard.tabProfile')}
        </button>
        <button
          type="button"
          onClick={() => setTab('security')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            tab === 'security'
              ? 'border-emerald-heritage text-emerald-heritage'
              : 'border-transparent text-charcoal-muted hover:text-emerald-heritage'
          }`}
        >
          <KeyRound className="h-4 w-4" />
          {t('dashboard.tabSecurity')}
        </button>
      </div>

      {tab === 'bookings' && (
        <div className="space-y-10">
          <section>
            <h2 className="mb-4 font-serif text-2xl font-semibold text-emerald-heritage">
              {t('dashboard.upcoming')}
            </h2>
            {bookingsLoading ? (
              <Skeleton className="h-36 w-full" />
            ) : upcoming.length === 0 ? (
              <Card className="p-8 text-center">
                <p className="text-sm text-charcoal-muted">{t('dashboard.emptyUpcoming')}</p>
                <Link to="/hotels" className="mt-4 inline-block">
                  <Button size="sm">{t('dashboard.browseRooms')}</Button>
                </Link>
              </Card>
            ) : (
              <div className="space-y-4">{upcoming.map((b) => renderBookingCard(b, true))}</div>
            )}
          </section>

          <section>
            <h2 className="mb-4 font-serif text-2xl font-semibold text-emerald-heritage">
              {t('dashboard.previous')}
            </h2>
            {previous.length === 0 ? (
              <Card className="p-6 text-center text-sm text-charcoal-muted">
                {t('dashboard.emptyPrevious')}
              </Card>
            ) : (
              <div className="space-y-4">{previous.map((b) => renderBookingCard(b, false))}</div>
            )}
          </section>
        </div>
      )}

      {tab === 'profile' && (
        <Card className="max-w-xl p-6">
          <h2 className="mb-4 font-serif text-2xl font-semibold text-emerald-heritage">
            {t('dashboard.profileTitle')}
          </h2>
          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div>
              <label htmlFor="prof-email" className="heritage-label">
                {t('auth.email')}
              </label>
              <input id="prof-email" type="email" value={user.email} disabled className="heritage-input bg-ivory-surface" />
            </div>
            <div>
              <label htmlFor="prof-name" className="heritage-label">
                {t('auth.fullName')}
              </label>
              <input
                id="prof-name"
                type="text"
                minLength={2}
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="heritage-input"
                required
              />
            </div>
            <div>
              <label htmlFor="prof-lang" className="heritage-label">
                {t('auth.preferredLanguage')}
              </label>
              <select
                id="prof-lang"
                value={preferredLang}
                onChange={(e) => setPreferredLang(e.target.value as LocaleCode)}
                className="heritage-input"
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="gu">ગુજરાતી (Gujarati)</option>
              </select>
            </div>
            <Button type="submit" disabled={profileMutation.isPending}>
              {profileMutation.isPending ? t('common.loading') : t('dashboard.saveChanges')}
            </Button>
          </form>
        </Card>
      )}

      {tab === 'security' && (
        <Card className="max-w-xl p-6">
          <h2 className="font-serif text-2xl font-semibold text-emerald-heritage">
            {t('dashboard.passwordTitle')}
          </h2>
          <p className="mb-4 mt-1 text-xs text-charcoal-muted">{t('dashboard.passwordHint')}</p>
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label htmlFor="pw-current" className="heritage-label">
                {t('dashboard.currentPassword')}
              </label>
              <input
                id="pw-current"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="heritage-input"
                required
              />
            </div>
            <div>
              <label htmlFor="pw-new" className="heritage-label">
                {t('dashboard.newPassword')}
              </label>
              <input
                id="pw-new"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="heritage-input"
                required
              />
            </div>
            <PasswordChecklist password={newPassword} />
            {securityError && (
              <div role="alert" className="rounded-sm border border-[#8B2635]/30 bg-[#FBECEE] px-3 py-2 text-xs text-[#8B2635]">
                {securityError}
              </div>
            )}
            <Button type="submit" disabled={passwordMutation.isPending}>
              {passwordMutation.isPending ? t('common.loading') : t('dashboard.updatePassword')}
            </Button>
          </form>
        </Card>
      )}

      <Modal
        open={Boolean(selectedBooking)}
        title={t('dashboard.detailTitle')}
        onClose={() => setSelectedBooking(null)}
      >
        {selectedBooking && (
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-charcoal-muted">{t('dashboard.reference')}</span>
              <span className="font-mono font-semibold text-gold-antique">
                {selectedBooking.booking_reference}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-charcoal-muted">{t('admin.property')}</span>
              <span className="font-medium">{selectedBooking.hotel_name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-charcoal-muted">{t('admin.room')}</span>
              <span className="font-medium">
                {selectedBooking.room_name} (#{selectedBooking.room_number})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-charcoal-muted">{t('dashboard.dates')}</span>
              <span>
                {formatIndianDate(selectedBooking.check_in, i18n.language)} —{' '}
                {formatIndianDate(selectedBooking.check_out, i18n.language)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-charcoal-muted">{t('dashboard.nightlyRate')}</span>
              <span>{formatINR(selectedBooking.nightly_rate, i18n.language)}</span>
            </div>
            <div className="flex justify-between border-t border-ivory-border pt-2 font-semibold text-emerald-heritage">
              <span>{t('dashboard.total')}</span>
              <span>{formatINR(selectedBooking.total_amount, i18n.language)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-charcoal-muted">{t('dashboard.payment')}</span>
              <StatusBadge
                status={selectedBooking.payment_status}
                label={t(`status.payment.${selectedBooking.payment_status}`)}
              />
            </div>
            <div className="flex justify-between">
              <span className="text-charcoal-muted">{t('dashboard.status')}</span>
              <StatusBadge
                status={selectedBooking.booking_status}
                label={t(`status.booking.${selectedBooking.booking_status}`)}
              />
            </div>
            {selectedBooking.special_requests && (
              <div className="rounded-sm bg-white p-3 text-xs text-charcoal-muted">
                <div className="mb-1 font-semibold text-charcoal">{t('dashboard.specialRequests')}</div>
                {selectedBooking.special_requests}
              </div>
            )}
            <div className="flex justify-end pt-3">
              <Button variant="outline" onClick={() => setSelectedBooking(null)}>
                {t('dashboard.close')}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={t('dashboard.cancelDialogTitle')}
        body={
          cancelTarget
            ? t('dashboard.cancelDialogBody', {
                ref: cancelTarget.booking_reference,
                hotel: cancelTarget.hotel_name,
              })
            : ''
        }
        confirmLabel={t('dashboard.confirmCancel')}
        cancelLabel={t('dashboard.keepBooking')}
        loading={cancelMutation.isPending}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) cancelMutation.mutate(cancelTarget.id)
        }}
      />
    </div>
  )
}
