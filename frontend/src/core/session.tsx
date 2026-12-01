// Phiên đăng nhập dùng chung cho mọi công cụ (một mã, vào một bên thì sang bên kia không phải nhập lại),
// + vai đang xem ở Hồ sơ (QL được xem thử vai khác) + ngày đang xem (đi tới/lùi ngày để thử).
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, setUnauthorizedHandler, setViewDay, tokenStore } from './api/client'
import type { Phien, Role, User } from './api/types'

interface Session {
  /** Có mã phiên trong trình duyệt (chưa chắc còn dùng được) */
  hasToken: boolean
  user: User | null
  /** Hôm nay theo ngày đang xem (YYYY-MM-DD) */
  today: string
  realToday: string
  allowDateTravel: boolean
  /** Vai đang xem ở Hồ sơ học viên */
  role: Role
  setRole: (r: Role) => void
  day: string | null // null = hôm nay thật
  setDay: (d: string | null) => void
  login: (code: string) => Promise<void>
  logout: () => void
  /** Quản lý ở Hồ sơ học viên */
  isQl: boolean
}

const Ctx = createContext<Session | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const [token, setToken] = useState<string | null>(() => tokenStore.get())
  const [viewRole, setViewRole] = useState<Role | null>(null)
  const [day, setDayState] = useState<string | null>(null)

  const phienQ = useQuery({ queryKey: ['phien', day], queryFn: () => api<Phien>('/auth/phien'), enabled: !!token, staleTime: 60_000 })
  const p = token ? phienQ.data : undefined
  const user = p?.user ?? null

  const logout = useCallback(() => {
    api('/auth/logout', { method: 'POST' }).catch(() => {})
    tokenStore.set(null)
    setToken(null)
    setViewRole(null)
    qc.clear()
  }, [qc])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      tokenStore.set(null)
      setToken(null)
      qc.clear()
    })
  }, [qc])

  const login = useCallback(async (code: string) => {
    const r = await api<{ token: string; user: User }>('/auth/login', { body: { code }, noDay: true })
    tokenStore.set(r.token)
    setToken(r.token)
  }, [])

  const setDay = useCallback((d: string | null) => {
    setViewDay(d)
    setDayState(d)
    qc.invalidateQueries()
  }, [qc])

  const isQl = user?.role === 'ql'
  const role: Role = (isQl && viewRole) || user?.role || 'gv'

  const value = useMemo(() => ({
    hasToken: !!token, user, today: p?.today || '', realToday: p?.realToday || '', allowDateTravel: !!p?.allowDateTravel,
    role, setRole: setViewRole, day, setDay, login, logout, isQl,
  }), [token, user, p, role, day, setDay, login, logout, isQl])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSession() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useSession ngoài SessionProvider')
  return s
}
