import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError } from '@/services/api'
import type { LocaleCode, User } from '@/types'

interface AuthContextValue {
  user: User | null
  loading: boolean
  refreshUser: () => Promise<void>
  login: (email: string, password: string) => Promise<User>
  register: (payload: {
    full_name: string
    email: string
    password: string
    preferred_language: LocaleCode
  }) => Promise<User>
  logout: () => Promise<void>
  setUser: (user: User | null) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    try {
      const current = await api.me()
      setUser(current)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshUser()
  }, [refreshUser])

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login({ email, password })
      setUser(res.user)
      return res.user
    },
    [],
  )

  const register = useCallback(
    async (payload: {
      full_name: string
      email: string
      password: string
      preferred_language: LocaleCode
    }) => {
      const res = await api.register(payload)
      setUser(res.user)
      if (res.user.preferred_language !== i18n.language) {
        void i18n.changeLanguage(res.user.preferred_language)
      }
      return res.user
    },
    [i18n],
  )

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } finally {
      setUser(null)
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, login, register, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
