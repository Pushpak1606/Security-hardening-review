import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Card, StatusBadge } from '@/components/ui/Primitives'
import { useToast } from '@/hooks/ToastContext'
import { api, ApiError } from '@/services/api'
import type { BookingStatus } from '@/types'
import { formatINR, formatIndianDate } from '@/utils/format'

const ALL_STATUSES: BookingStatus[] = ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED']

export function AdminBookingsPage() {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState<BookingStatus | ''>('')

  const { data: bookings = [] } = useQuery({
    queryKey: ['admin-bookings', filter],
    queryFn: () => api.adminBookings(filter || undefined),
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: BookingStatus }) =>
      api.adminUpdateBookingStatus(id, { booking_status: status }),
    onSuccess: () => {
      toast.showSuccess(t('admin.savedSuccess'))
      void queryClient.invalidateQueries({ queryKey: ['admin-bookings'] })
      void queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
    },
    onError: (err) => toast.showError(err instanceof ApiError ? err.message : t('common.error')),
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-3xl font-semibold text-emerald-heritage">
          {t('admin.navBookings')}
        </h2>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as BookingStatus | '')}
          className="heritage-input w-auto py-1.5"
        >
          <option value="">{t('listings.allTypes')}</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`status.booking.${s}`)}
            </option>
          ))}
        </select>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ivory-border bg-ivory text-xs uppercase tracking-[0.06em] text-charcoal-muted">
              <tr>
                <th className="px-4 py-3">{t('dashboard.reference')}</th>
                <th className="px-4 py-3">{t('admin.guest')}</th>
                <th className="px-4 py-3">{t('admin.property')}</th>
                <th className="px-4 py-3">{t('dashboard.dates')}</th>
                <th className="px-4 py-3">{t('dashboard.total')}</th>
                <th className="px-4 py-3">{t('dashboard.payment')}</th>
                <th className="px-4 py-3">{t('dashboard.status')}</th>
                <th className="px-4 py-3">{t('admin.updateStatus')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-border">
              {bookings.map((b) => (
                <tr key={b.id} className="hover:bg-ivory/60">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-gold-antique">
                    {b.booking_reference}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{b.guest_name ?? '—'}</div>
                    <div className="text-xs text-charcoal-muted">{b.guest_email ?? ''}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {b.hotel_name} · #{b.room_number}
                  </td>
                  <td className="px-4 py-3 text-xs text-charcoal-muted">
                    {formatIndianDate(b.check_in, i18n.language)} —{' '}
                    {formatIndianDate(b.check_out, i18n.language)}
                  </td>
                  <td className="px-4 py-3 font-medium">
                    {formatINR(b.total_amount, i18n.language)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      status={b.payment_status}
                      label={t(`status.payment.${b.payment_status}`)}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      status={b.booking_status}
                      label={t(`status.booking.${b.booking_status}`)}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={t('admin.updateStatus')}
                      value={b.booking_status}
                      onChange={(e) =>
                        statusMutation.mutate({
                          id: b.id,
                          status: e.target.value as BookingStatus,
                        })
                      }
                      className="heritage-input w-auto py-1 text-xs"
                    >
                      {ALL_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {t(`status.booking.${s}`)}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
