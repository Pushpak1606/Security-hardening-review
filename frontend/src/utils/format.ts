import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const INTL_LOCALE_MAP: Record<string, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  gu: 'gu-IN',
}

export function formatINR(amount: string | number, locale = 'en'): string {
  const num = typeof amount === 'string' ? Number(amount) : amount
  if (!Number.isFinite(num)) return '₹0'
  const intlLocale = INTL_LOCALE_MAP[locale] ?? 'en-IN'
  return new Intl.NumberFormat(intlLocale, {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num)
}

export function formatIndianDate(dateStr: string, locale = 'en'): string {
  if (!dateStr) return ''
  const parsed = dateStr.length === 10 ? new Date(`${dateStr}T00:00:00+05:30`) : new Date(dateStr)
  if (Number.isNaN(parsed.getTime())) return dateStr
  const intlLocale = INTL_LOCALE_MAP[locale] ?? 'en-IN'
  return new Intl.DateTimeFormat(intlLocale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(parsed)
}

export function formatIndianDateTime(dateStr: string, locale = 'en'): string {
  if (!dateStr) return ''
  const parsed = new Date(dateStr)
  if (Number.isNaN(parsed.getTime())) return dateStr
  const intlLocale = INTL_LOCALE_MAP[locale] ?? 'en-IN'
  return new Intl.DateTimeFormat(intlLocale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(parsed)
}

export function todayDateInputIST(): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(new Date())
}

export function addDaysToDateInput(dateStr: string, days: number): string {
  const base = new Date(`${dateStr}T00:00:00Z`)
  base.setUTCDate(base.getUTCDate() + days)
  return base.toISOString().slice(0, 10)
}
