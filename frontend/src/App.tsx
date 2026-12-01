// Gốc giao diện: đăng nhập một lần, rồi vào công cụ theo vai.
//   Hồ sơ học viên: /viec, /bao-luu, /hoc-vien… (ho-so/)
import { Navigate, Route, Routes } from 'react-router-dom'
import { Loading } from './core/components/bits'
import { LoginPage } from './core/LoginPage'
import { useSession } from './core/session'
import { useMeta, useTabs } from './ho-so/api'
import { hoSoRoutes } from './ho-so/routes'
import { homeTab, TABS } from './ho-so/tabs'

export function App() {
  const { hasToken, user, role } = useSession()
  const coHs = !!user?.role
  const tabsQ = useTabs({ enabled: coHs })
  const meta = useMeta(coHs)
  if (!hasToken) return <LoginPage />
  // Chờ số việc từng tab để mở đúng tab đang có việc (như bản gốc)
  if (!user || (coHs && (tabsQ.isPending || !meta))) return <Loading label="Đang mở…" />
  const home = TABS[homeTab(role, tabsQ.data)].path
  return (
    <Routes>
      <Route index element={<Navigate to={home} replace />} />
      {hoSoRoutes(home)}
    </Routes>
  )
}
