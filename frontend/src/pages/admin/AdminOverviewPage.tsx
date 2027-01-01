import { useQuery } from '@tanstack/react-query'
import { BedDouble, Building2, CalendarCheck, Users, Wallet, DoorOpen } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, Skeleton, StatusBadge } from '@/components/ui/Primitives'
import { api } from '@/services/api'
import { formatINR, formatIndianDate } from '@/utils/format'

export function AdminOverviewPage() {
  const { t, i18n } = useTranslation()
  const { data: stats, isLoading } = useQuery({ queryKey: ['admin-stats'], queryFn: api.adminStats })

  if (isLoading || !stats) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} className="h-28 w-full" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    )
  }

  const kpis = [
    { label: t('admin.kpiTotalBookings'), value: String(stats.total_bookings), icon: CalendarCheck },
    { label: t('admin.kpiAvailableRooms'), value: String(stats.available_rooms_today), icon: DoorOpen },
    { label: t('admin.kpiOccupiedRooms'), value: String(stats.occupied_rooms_today), icon: BedDouble },
    {
      label: t('admin.kpiRevenue'),
      value: formatINR(stats.confirmed_revenue_inr, i18n.language),
      icon: Wallet,
    },
    { label: t('admin.kpiHotels'), value: String(stats.total_hotels), icon: Building2 },
    { label: t('admin.kpiCustomers'), value: String(stats.total_customers), icon: Users },
  ]

  const chartData = Object.entries(stats.booking_status_counts).map(([statusKey, count]) => ({
    name: t(`status.booking.${statusKey}`),
    count,
  }))

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpis.map(({ label, value, icon: Icon }) => (
          <Card key={label} className="flex items-center justify-between p-5">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-charcoal-muted">
                {label}
              </div>
              <div className="mt-2 font-serif text-3xl font-semibold text-emerald-heritage">{value}</div>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-sm bg-emerald-tint text-emerald-heritage">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
          </Card>
        ))}
      </div>

      <Card className="p-6">
        <h2 className="mb-4 font-serif text-2xl font-semibold text-emerald-heritage">
          {t('admin.chartTitle')}
        </h2>
        {stats.total_bookings === 0 ? (
          <p className="py-12 text-center text-sm text-charcoal-muted">{t('admin.chartNoData')}</p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5DDD0" />
                <XAxis dataKey="name" tick={{ fill: '#5A655D', fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#5A655D', fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAF8F3',
                    borderColor: '#E5DDD0',
                    borderRadius: '2px',
                  }}
                />
                <Bar dataKey="count" fill="#123C32" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-ivory-border px-6 py-4">
          <h2 className="font-serif text-2xl font-semibold text-emerald-heritage">
            {t('admin.recentBookings')}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ivory-border bg-ivory text-xs uppercase tracking-[0.06em] text-charcoal-muted">
              <tr>
                <th className="px-5 py-3">{t('dashboard.reference')}</th>
                <th className="px-5 py-3">{t('admin.guest')}</th>
                <th className="px-5 py-3">{t('admin.property')}</th>
                <th className="px-5 py-3">{t('dashboard.dates')}</th>
                <th className="px-5 py-3">{t('dashboard.total')}</th>
                <th className="px-5 py-3">{t('dashboard.status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-border">
              {stats.recent_bookings.map((b) => (
                <tr key={b.id} className="hover:bg-ivory/60">
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-gold-antique">
                    {b.booking_reference}
                  </td>
                  <td className="px-5 py-3">{b.guest_name ?? '—'}</td>
                  <td className="px-5 py-3">
                    {b.hotel_name} · {b.room_number}
                  </td>
                  <td className="px-5 py-3 text-xs text-charcoal-muted">
                    {formatIndianDate(b.check_in, i18n.language)} —{' '}
                    {formatIndianDate(b.check_out, i18n.language)}
                  </td>
                  <td className="px-5 py-3 font-medium">
                    {formatINR(b.total_amount, i18n.language)}
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge
                      status={b.booking_status}
                      label={t(`status.booking.${b.booking_status}`)}
                    />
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
