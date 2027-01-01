import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowLeft,
  BedDouble,
  Building2,
  CalendarRange,
  FileSearch,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { LanguageSelector } from '@/components/LanguageSelector'
import { Button } from '@/components/ui/Primitives'
import { useAuth } from '@/hooks/AuthContext'

export function AdminLayout() {
  const { t } = useTranslation()
  const { user, loading, logout } = useAuth()
  const navigate = useNavigate()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory text-sm text-charcoal-muted">
        {t('common.loading')}
      </div>
    )
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory p-6">
        <div className="max-w-md rounded-sm border border-ivory-border bg-white p-8 text-center shadow-card">
          <ShieldCheck className="mx-auto mb-3 h-10 w-10 text-emerald-heritage" />
          <h1 className="font-serif text-2xl font-semibold text-emerald-heritage">
            {t('admin.accessDeniedTitle')}
          </h1>
          <p className="mt-2 text-sm text-charcoal-muted">{t('admin.accessDeniedBody')}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/login">
              <Button>{t('nav.signIn')}</Button>
            </Link>
            <Link to="/">
              <Button variant="outline">{t('admin.backToSite')}</Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (user.role !== 'ADMIN') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory p-6">
        <div className="max-w-md rounded-sm border border-ivory-border bg-white p-8 text-center shadow-card">
          <ShieldCheck className="mx-auto mb-3 h-10 w-10 text-[#8B2635]" />
          <h1 className="font-serif text-2xl font-semibold text-emerald-heritage">
            {t('admin.accessDeniedTitle')}
          </h1>
          <p className="mt-2 text-sm text-charcoal-muted">{t('admin.accessDeniedBody')}</p>
          <Link to="/" className="mt-6 inline-block">
            <Button variant="outline">{t('admin.backToSite')}</Button>
          </Link>
        </div>
      </div>
    )
  }

  const navItems = [
    { to: '/admin', end: true, label: t('admin.navOverview'), icon: LayoutDashboard },
    { to: '/admin/hotels', end: false, label: t('admin.navHotels'), icon: Building2 },
    { to: '/admin/rooms', end: false, label: t('admin.navRooms'), icon: BedDouble },
    { to: '/admin/bookings', end: false, label: t('admin.navBookings'), icon: CalendarRange },
    { to: '/admin/audit', end: false, label: t('admin.navAudit'), icon: FileSearch },
    { to: '/admin/health', end: false, label: t('admin.navHealth'), icon: Activity },
  ]

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  return (
    <div className="flex min-h-screen bg-ivory text-charcoal">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-emerald-deep bg-emerald-heritage text-ivory lg:flex">
        <div className="border-b border-white/10 p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-emerald-deep text-gold-light">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <div className="font-serif text-xl font-semibold leading-tight">{t('admin.consoleTitle')}</div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-gold-light">{t('brand.platform')}</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 p-3" aria-label="Admin Navigation">
          {navItems.map(({ to, end, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-sm px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-emerald-deep text-gold-light'
                    : 'text-ivory/80 hover:bg-emerald-soft hover:text-ivory'
                }`
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/10 p-4">
          <Link
            to="/"
            className="flex items-center gap-2 text-xs font-medium text-ivory/80 hover:text-gold-light"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('admin.backToSite')}
          </Link>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-ivory-border bg-white px-4 sm:px-6">
          <div className="min-w-0">
            <h1 className="truncate font-serif text-xl font-semibold text-emerald-heritage">
              {t('admin.consoleSubtitle')}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <LanguageSelector />
            <span className="hidden text-xs font-medium text-charcoal-muted sm:inline">
              {user.full_name}
            </span>
            <Button variant="ghost" size="sm" onClick={() => void handleLogout()}>
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">{t('nav.signOut')}</span>
            </Button>
          </div>
        </header>

        {/* Mobile admin nav */}
        <nav className="flex gap-1 overflow-x-auto border-b border-ivory-border bg-ivory-surface px-3 py-2 lg:hidden">
          {navItems.map(({ to, end, label }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-sm px-3 py-1.5 text-xs font-medium ${
                  isActive ? 'bg-emerald-heritage text-ivory' : 'text-charcoal hover:bg-white'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
