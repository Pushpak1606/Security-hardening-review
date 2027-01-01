import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Check, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button, Card } from '@/components/ui/Primitives'
import { useAuth } from '@/hooks/AuthContext'
import { useToast } from '@/hooks/ToastContext'
import { ApiError } from '@/services/api'
import type { LocaleCode } from '@/types'

const STRONG_PW_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{12,128}$/

export function PasswordChecklist({ password }: { password: string }) {
  const { t } = useTranslation()
  const rules = [
    { ok: password.length >= 12 && password.length <= 128, label: t('auth.reqLength') },
    { ok: /[A-Z]/.test(password), label: t('auth.reqUpper') },
    { ok: /[a-z]/.test(password), label: t('auth.reqLower') },
    { ok: /\d/.test(password), label: t('auth.reqDigit') },
    { ok: /[^A-Za-z0-9\s]/.test(password), label: t('auth.reqSpecial') },
  ]
  return (
    <div className="rounded-sm border border-ivory-border bg-ivory p-3">
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-charcoal-muted">
        {t('auth.passwordRequirements')}
      </div>
      <ul className="space-y-1">
        {rules.map((r) => (
          <li
            key={r.label}
            className={`flex items-center gap-1.5 text-xs ${
              r.ok ? 'text-emerald-heritage font-medium' : 'text-charcoal-muted'
            }`}
          >
            <Check className={`h-3.5 w-3.5 ${r.ok ? 'opacity-100' : 'opacity-25'}`} />
            <span>{r.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function LoginPage() {
  const { t } = useTranslation()
  const { login } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [showPw, setShowPw] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const schema = z.object({
    email: z.string().email(t('auth.validationEmail')),
    password: z.string().min(1, t('auth.validationPasswordRequired')),
  })
  type FormData = z.infer<typeof schema>

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) })

  const from = (location.state as { from?: string } | null)?.from ?? null

  const onSubmit = async (values: FormData) => {
    setServerError(null)
    try {
      const loggedUser = await login(values.email, values.password)
      toast.showSuccess(t('auth.loginSuccess'))
      if (from) navigate(from)
      else if (loggedUser.role === 'ADMIN') navigate('/admin')
      else navigate('/dashboard')
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : t('common.error'))
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-14 sm:px-6">
      <Card className="p-7 sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-sm bg-emerald-heritage text-gold-light">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h1 className="font-serif text-3xl font-semibold text-emerald-heritage">
            {t('auth.loginTitle')}
          </h1>
          <p className="mt-1 text-sm text-charcoal-muted">{t('auth.loginSubtitle')}</p>
        </div>

        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="login-email" className="heritage-label">
              {t('auth.email')}
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              className="heritage-input"
              {...register('email')}
            />
            {errors.email && (
              <p role="alert" className="mt-1 text-xs text-[#8B2635]">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="login-password" className="heritage-label">
              {t('auth.password')}
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                className="heritage-input pr-10"
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? t('auth.hidePassword') : t('auth.showPassword')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-charcoal-muted hover:text-emerald-heritage"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p role="alert" className="mt-1 text-xs text-[#8B2635]">
                {errors.password.message}
              </p>
            )}
          </div>

          {serverError && (
            <div
              role="alert"
              className="rounded-sm border border-[#8B2635]/30 bg-[#FBECEE] px-3 py-2 text-xs text-[#8B2635]"
            >
              {serverError}
            </div>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? t('common.loading') : t('auth.submitLogin')}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-charcoal-muted">
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="font-semibold text-emerald-heritage hover:text-gold-antique">
            {t('auth.createOne')}
          </Link>
        </p>
        <p className="mt-4 border-t border-ivory-border pt-3 text-center text-[11px] text-charcoal-muted">
          {t('auth.securityNotice')}
        </p>
      </Card>
    </div>
  )
}

export function RegisterPage() {
  const { t, i18n } = useTranslation()
  const { register: registerAccount } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [showPw, setShowPw] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const schema = z
    .object({
      full_name: z.string().trim().min(2, t('auth.validationName')).max(120),
      email: z.string().email(t('auth.validationEmail')),
      password: z.string().regex(STRONG_PW_REGEX, t('auth.validationPasswordPolicy')),
      confirm_password: z.string(),
      preferred_language: z.enum(['en', 'hi', 'gu']),
    })
    .refine((data) => data.password === data.confirm_password, {
      message: t('auth.validationPasswordMismatch'),
      path: ['confirm_password'],
    })
  type FormData = z.infer<typeof schema>

  const initialLang = (['en', 'hi', 'gu'].includes(i18n.language) ? i18n.language : 'en') as LocaleCode

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { preferred_language: initialLang },
  })

  const passwordValue = watch('password', '')

  const onSubmit = async (values: FormData) => {
    setServerError(null)
    try {
      await registerAccount({
        full_name: values.full_name,
        email: values.email,
        password: values.password,
        preferred_language: values.preferred_language,
      })
      toast.showSuccess(t('auth.registerSuccess'))
      navigate('/dashboard')
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : t('common.error'))
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12 sm:px-6">
      <Card className="p-7 sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-sm bg-emerald-heritage text-gold-light">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h1 className="font-serif text-3xl font-semibold text-emerald-heritage">
            {t('auth.registerTitle')}
          </h1>
          <p className="mt-1 text-sm text-charcoal-muted">{t('auth.registerSubtitle')}</p>
        </div>

        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="reg-name" className="heritage-label">
              {t('auth.fullName')}
            </label>
            <input id="reg-name" type="text" autoComplete="name" className="heritage-input" {...register('full_name')} />
            {errors.full_name && (
              <p role="alert" className="mt-1 text-xs text-[#8B2635]">
                {errors.full_name.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="reg-email" className="heritage-label">
              {t('auth.email')}
            </label>
            <input id="reg-email" type="email" autoComplete="email" className="heritage-input" {...register('email')} />
            {errors.email && (
              <p role="alert" className="mt-1 text-xs text-[#8B2635]">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="reg-lang" className="heritage-label">
              {t('auth.preferredLanguage')}
            </label>
            <select id="reg-lang" className="heritage-input" {...register('preferred_language')}>
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="gu">ગુજરાતી (Gujarati)</option>
            </select>
          </div>

          <div>
            <label htmlFor="reg-password" className="heritage-label">
              {t('auth.password')}
            </label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPw ? 'text' : 'password'}
                autoComplete="new-password"
                className="heritage-input pr-10"
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? t('auth.hidePassword') : t('auth.showPassword')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-charcoal-muted hover:text-emerald-heritage"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p role="alert" className="mt-1 text-xs text-[#8B2635]">
                {errors.password.message}
              </p>
            )}
          </div>

          <PasswordChecklist password={passwordValue} />

          <div>
            <label htmlFor="reg-confirm" className="heritage-label">
              {t('auth.confirmPassword')}
            </label>
            <input
              id="reg-confirm"
              type={showPw ? 'text' : 'password'}
              autoComplete="new-password"
              className="heritage-input"
              {...register('confirm_password')}
            />
            {errors.confirm_password && (
              <p role="alert" className="mt-1 text-xs text-[#8B2635]">
                {errors.confirm_password.message}
              </p>
            )}
          </div>

          {serverError && (
            <div
              role="alert"
              className="rounded-sm border border-[#8B2635]/30 bg-[#FBECEE] px-3 py-2 text-xs text-[#8B2635]"
            >
              {serverError}
            </div>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? t('common.loading') : t('auth.submitRegister')}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-charcoal-muted">
          {t('auth.hasAccount')}{' '}
          <Link to="/login" className="font-semibold text-emerald-heritage hover:text-gold-antique">
            {t('auth.signInLink')}
          </Link>
        </p>
      </Card>
    </div>
  )
}
