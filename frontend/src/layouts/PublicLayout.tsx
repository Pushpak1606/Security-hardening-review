import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Menu, ShieldCheck, X, LogOut, LayoutDashboard, CalendarCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { LanguageSelector } from '@/components/LanguageSelector'
import { Button } from '@/components/ui/Primitives'
import { useAuth } from '@/hooks/AuthContext'

export function PublicLayout() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleLogout = async () => {
    await logout()
    setMobileOpen(false)
    navigate('/')
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors ${
      isActive ? 'text-gold-antique' : 'text-charcoal hover:text-emerald-heritage'
    }`

  return (
    <div className="flex min-h-screen flex-col bg-ivory text-charcoal">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-emerald-heritage focus:px-4 focus:py-2 focus:text-sm focus:text-ivory"
      >
        {t('nav.skipToContent')}
      </a>

      <header className="sticky top-0 z-40 border-b border-ivory-border bg-ivory/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-emerald-heritage text-gold-light">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <div className="font-serif text-xl font-semibold tracking-tight text-emerald-heritage">
                {t('brand.name')}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-antique">
                {t('brand.platform')}
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary">
            <NavLink to="/" end className={navLinkClass}>
              {t('nav.home')}
            </NavLink>
            <NavLink to="/hotels" className={navLinkClass}>
              {t('nav.hotels')}
            </NavLink>
            {user && (
              <NavLink to="/dashboard" className={navLinkClass}>
                {t('nav.myBookings')}
              </NavLink>
            )}
            {user?.role === 'ADMIN' && (
              <NavLink to="/admin" className={navLinkClass}>
                {t('nav.admin')}
              </NavLink>
            )}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <LanguageSelector />
            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/dashboard"
                  className="rounded-sm border border-ivory-border bg-white px-3 py-1.5 text-xs font-medium text-emerald-heritage hover:bg-emerald-tint"
                >
                  {user.full_name}
                </Link>
                <Button variant="ghost" size="sm" onClick={() => void handleLogout()}>
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  {t('nav.signOut')}
                </Button>
              </div>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="outline" size="sm">
                    {t('nav.signIn')}
                  </Button>
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="sm">
                    {t('nav.register')}
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="rounded-sm p-2 text-emerald-heritage hover:bg-ivory-surface md:hidden"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? t('nav.closeMenu') : t('nav.openMenu')}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-ivory-border bg-ivory px-4 pb-5 pt-3 md:hidden">
            <div className="flex flex-col gap-3">
              <Link to="/" onClick={() => setMobileOpen(false)} className="py-1 text-sm font-medium">
                {t('nav.home')}
              </Link>
              <Link to="/hotels" onClick={() => setMobileOpen(false)} className="py-1 text-sm font-medium">
                {t('nav.hotels')}
              </Link>
              {user && (
                <Link
                  to="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center gap-2 py-1 text-sm font-medium"
                >
                  <CalendarCheck className="h-4 w-4 text-gold-antique" />
                  {t('nav.myBookings')}
                </Link>
              )}
              {user?.role === 'ADMIN' && (
                <Link
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center gap-2 py-1 text-sm font-medium"
                >
                  <LayoutDashboard className="h-4 w-4 text-gold-antique" />
                  {t('nav.admin')}
                </Link>
              )}
              <div className="border-t border-ivory-border pt-3">
                <LanguageSelector />
              </div>
              {user ? (
                <Button variant="outline" size="sm" onClick={() => void handleLogout()}>
                  <LogOut className="h-4 w-4" />
                  {t('nav.signOut')}
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Link to="/login" className="flex-1" onClick={() => setMobileOpen(false)}>
                    <Button variant="outline" size="sm" className="w-full">
                      {t('nav.signIn')}
                    </Button>
                  </Link>
                  <Link to="/register" className="flex-1" onClick={() => setMobileOpen(false)}>
                    <Button variant="primary" size="sm" className="w-full">
                      {t('nav.register')}
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main id="main-content" className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-emerald-deep bg-emerald-heritage text-ivory">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3 lg:px-8">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-gold-light" aria-hidden="true" />
              <span className="font-serif text-xl font-semibold">{t('brand.name')}</span>
            </div>
            <p className="text-sm leading-relaxed text-ivory/80">{t('home.footerAbout')}</p>
          </div>
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-gold-light">
              {t('home.footerExplore')}
            </h3>
            <ul className="space-y-2 text-sm text-ivory/85">
              <li>
                <Link to="/" className="hover:text-gold-light">
                  {t('nav.home')}
                </Link>
              </li>
              <li>
                <Link to="/hotels" className="hover:text-gold-light">
                  {t('nav.hotels')}
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-gold-light">
                  {t('nav.signIn')}
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-gold-light">
                  {t('nav.register')}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-gold-light">
              {t('brand.platform')}
            </h3>
            <p className="text-sm leading-relaxed text-ivory/80">{t('home.footerSecurityNote')}</p>
            <div className="mt-4">
              <LanguageSelector dark />
            </div>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-ivory/70">
          {t('home.footerCopyright', { year: new Date().getFullYear() })}
        </div>
      </footer>
    </div>
  )
}
