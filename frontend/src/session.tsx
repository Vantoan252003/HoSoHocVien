// Phiên đăng nhập + vai đang xem (QL được xem thử vai khác) + ngày đang xem (đi tới/lùi ngày để thử).
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, setUnauthorizedHandler, setViewDay, tokenStore } from './api/client'
import type { Meta, Role, User } from './api/types'

interface Session {
  user: User | null
  meta: Meta | undefined
  role: Role // vai đang xem
  setRole: (r: Role) => void
  day: string | null // null = hôm nay thật
  setDay: (d: string | null) => void
  login: (code: string) => Promise<void>
  logout: () => void
  isQl: boolean
}

const Ctx = createContext<Session | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const [token, setToken] = useState<string | null>(() => tokenStore.get())
  const [viewRole, setViewRole] = useState<Role | null>(null)
  const [day, setDayState] = useState<string | null>(null)

  const metaQ = useQuery({ queryKey: ['meta', day], queryFn: () => api<Meta>('/meta'), enabled: !!token, staleTime: 60_000 })
  const user = token ? metaQ.data?.user ?? null : null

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

  const value = useMemo(() => ({ user, meta: metaQ.data, role, setRole: setViewRole, day, setDay, login, logout, isQl }),
    [user, metaQ.data, role, day, setDay, login, logout, isQl])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSession() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useSession ngoài SessionProvider')
  return s
}

export function useHasToken() {
  return !!tokenStore.get()
}
