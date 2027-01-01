import { Globe } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { SupportedLocale } from '@/i18n'

const LOCALE_OPTIONS: Array<{ code: SupportedLocale; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'gu', label: 'ગુજરાતી' },
]

export function LanguageSelector({ dark = false }: { dark?: boolean }) {
  const { i18n, t } = useTranslation()

  return (
    <label className="inline-flex items-center gap-1.5 text-xs font-medium">
      <Globe className={`h-3.5 w-3.5 ${dark ? 'text-gold-light' : 'text-gold-antique'}`} aria-hidden="true" />
      <span className="sr-only">{t('nav.language')}</span>
      <select
        aria-label={t('nav.language')}
        value={(i18n.language || 'en').slice(0, 2)}
        onChange={(e) => {
          void i18n.changeLanguage(e.target.value)
        }}
        className={`cursor-pointer rounded-sm border px-2 py-1 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-gold-antique ${
          dark
            ? 'border-white/20 bg-emerald-deep text-ivory'
            : 'border-ivory-border bg-white text-charcoal'
        }`}
      >
        {LOCALE_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code} className="bg-white text-charcoal">
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  )
}
