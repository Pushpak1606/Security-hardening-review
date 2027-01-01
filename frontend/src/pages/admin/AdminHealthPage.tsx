import { useQuery } from '@tanstack/react-query'
import { Activity, Clock, Database, Gauge, RefreshCw, ShieldAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, Skeleton } from '@/components/ui/Primitives'
import { api } from '@/services/api'

export function AdminHealthPage() {
  const { t } = useTranslation()
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-metrics'],
    queryFn: api.adminMetrics,
    refetchInterval: 15000,
  })

  if (isLoading || !data) {
    return <Skeleton className="h-64 w-full" />
  }

  const m = data.metrics

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-3xl font-semibold text-emerald-heritage">
            {t('admin.healthTitle')}
          </h2>
          <p className="mt-1 text-xs text-charcoal-muted">{t('admin.healthScopeNote')}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          <RefreshCw className="h-3.5 w-3.5" />
          {t('common.refresh')}
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-charcoal-muted">
              {t('admin.dbStatus')}
            </span>
            <Database className="h-4 w-4 text-emerald-heritage" />
          </div>
          <div className="mt-3">
            <Badge tone={data.database_status === 'healthy' ? 'emerald' : 'danger'}>
              {data.database_status.toUpperCase()}
            </Badge>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-charcoal-muted">
              {t('admin.uptime')}
            </span>
            <Clock className="h-4 w-4 text-emerald-heritage" />
          </div>
          <div className="mt-2 font-serif text-3xl font-semibold text-emerald-heritage">
            {t('common.seconds', { count: Math.round(m.uptime_seconds) })}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-charcoal-muted">
              {t('admin.totalRequests')}
            </span>
            <Activity className="h-4 w-4 text-emerald-heritage" />
          </div>
          <div className="mt-2 font-serif text-3xl font-semibold text-emerald-heritage">
            {m.total_requests}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-charcoal-muted">
              {t('admin.errorRate')}
            </span>
            <ShieldAlert className="h-4 w-4 text-gold-antique" />
          </div>
          <div className="mt-2 font-serif text-3xl font-semibold text-emerald-heritage">
            {m.error_rate_percent}%
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-charcoal-muted">
              {t('admin.avgLatency')}
            </span>
            <Gauge className="h-4 w-4 text-emerald-heritage" />
          </div>
          <div className="mt-2 font-serif text-3xl font-semibold text-emerald-heritage">
            {t('common.ms', { value: m.average_response_time_ms })}
          </div>
        </Card>

        <Card className="p-5">
          <div className="text-xs font-semibold uppercase tracking-[0.08em] text-charcoal-muted">
            {t('admin.environment')} / {t('admin.version')}
          </div>
          <div className="mt-2 text-sm font-medium text-emerald-heritage">
            {data.environment} · v{data.version}
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <h3 className="mb-4 font-serif text-2xl font-semibold text-emerald-heritage">
          {t('admin.statusBreakdown')}
        </h3>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {Object.entries(m.status_buckets).map(([bucket, count]) => (
            <div key={bucket} className="rounded-sm border border-ivory-border bg-ivory p-4 text-center">
              <div className="font-mono text-xs font-semibold text-gold-antique">{bucket}</div>
              <div className="mt-1 font-serif text-3xl font-semibold text-emerald-heritage">{count}</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
