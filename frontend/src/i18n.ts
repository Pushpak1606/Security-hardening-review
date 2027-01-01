import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '@/locales/en.json'
import hi from '@/locales/hi.json'
import gu from '@/locales/gu.json'

export const SUPPORTED_LOCALES = ['en', 'hi', 'gu'] as const
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number]

const STORAGE_KEY = 'hotelshield_lang'

function getInitialLocale(): SupportedLocale {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved && (SUPPORTED_LOCALES as readonly string[]).includes(saved)) {
      return saved as SupportedLocale
    }
  } catch {
    // Ignore storage errors (e.g., privacy mode)
  }
  return 'en'
}

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    gu: { translation: gu },
  },
  lng: typeof window !== 'undefined' ? getInitialLocale() : 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false, // React safely escapes rendered values
  },
})

i18n.on('languageChanged', (lng) => {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lng
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, lng)
  } catch {
    // Ignore storage errors
  }
})

export default i18n
