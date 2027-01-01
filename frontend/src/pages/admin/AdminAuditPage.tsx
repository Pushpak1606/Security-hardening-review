import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button, Card, StatusBadge } from '@/components/ui/Primitives'
import { api } from '@/services/api'
import { formatIndianDateTime } from '@/utils/format'

export function AdminAuditPage() {
  const { t, i18n } = useTranslation()
  const [actionFilter, setActionFilter] = useState('')

  const { data: logs = [], refetch } = useQuery({
    queryKey: ['admin-audit', actionFilter],
    queryFn: () => api.adminAuditLogs(actionFilter.trim() || undefined),
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-3xl font-semibold text-emerald-heritage">
          {t('admin.auditTitle')}
        </h2>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            placeholder={t('admin.auditFilter')}
            className="heritage-input w-56 py-1.5"
          />
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t('common.refresh')}
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-ivory-border bg-ivory uppercase tracking-[0.06em] text-charcoal-muted">
              <tr>
                <th className="px-4 py-3">{t('admin.auditTimestamp')}</th>
                <th className="px-4 py-3">{t('admin.auditAction')}</th>
                <th className="px-4 py-3">{t('admin.auditOutcome')}</th>
                <th className="px-4 py-3">{t('admin.auditActor')}</th>
                <th className="px-4 py-3">{t('admin.auditResource')}</th>
                <th className="px-4 py-3">{t('admin.auditRequestId')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-border">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-charcoal-muted">
                    {t('admin.auditEmpty')}
                  </td>
                </tr>
              ) : (
                logs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-ivory/60">
                    <td className="px-4 py-3 whitespace-nowrap text-charcoal-muted">
                      {formatIndianDateTime(entry.event_timestamp, i18n.language)}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-emerald-heritage">
                      {entry.action}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={entry.outcome} label={entry.outcome} />
                    </td>
                    <td className="px-4 py-3">{entry.actor_id ?? '—'}</td>
                    <td className="px-4 py-3">
                      {entry.resource_type}
                      {entry.resource_id ? `:${entry.resource_id}` : ''}
                    </td>
                    <td className="px-4 py-3 font-mono text-charcoal-muted">
                      {entry.request_id.slice(0, 12)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
