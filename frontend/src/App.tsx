// Gốc giao diện: đăng nhập một lần (phiên dùng chung), rồi vào công cụ theo vai. Bấm qua lại không phải nhập mã lại.
//   Hồ sơ học viên: /viec, /bao-luu, /hoc-vien… (ho-so/)  — nút "Đăng ký ca →" trên thanh trên
//   Đăng ký ca:     /dang-ky-ca/…              (dang-ky-ca/) — nút "Hồ sơ học viên →" trên thanh trên
//   Giám đốc:       /giam-doc/…                (giam-doc/) — nút "Giám đốc" ở hàng đổi vai, chỉ người máy chủ cho phép
// Mỗi công cụ một bộ CSS gốc riêng, chỉ gắn khi đang mở công cụ đó (core/styles/CssRieng).
import { Navigate, Route, Routes } from 'react-router-dom'
import { Loading } from './core/components/bits'
import { LoginPage } from './core/LoginPage'
import { useSession } from './core/session'
import { CssRieng } from './core/styles/CssRieng'
import gocCss from './core/styles/goc.css?inline'
import { CaApp } from './dang-ky-ca/CaApp'
import caCss from './dang-ky-ca/ca.css?inline'
import { GiamDocApp } from './giam-doc/GiamDocApp'
import { useMeta, useTabs } from './ho-so/api'
import { hoSoRoutes } from './ho-so/routes'
import { homeTab, TABS } from './ho-so/tabs'

function HoSoApp() {
  const { hasToken, user, role } = useSession()
  const coHs = !!user?.role
  const tabsQ = useTabs({ enabled: coHs })
  const meta = useMeta(coHs)
  if (!hasToken) return <LoginPage />
  if (user && !coHs) return <Navigate to="/dang-ky-ca" replace /> // chỉ có lịch ca: sang Đăng ký ca
  // Chờ số việc từng tab để mở đúng tab đang có việc (như bản gốc)
  if (!user || tabsQ.isPending || !meta) return <Loading label="Đang mở…" />
  const home = TABS[homeTab(role, tabsQ.data)].path
  return (
    <Routes>
      <Route index element={<Navigate to={home} replace />} />
      {hoSoRoutes(home)}
    </Routes>
  )
}

export function App() {
  return (
    <Routes>
      <Route path="/dang-ky-ca/*" element={<CssRieng css={caCss} ten="ca"><CaApp /></CssRieng>} />
      <Route path="/giam-doc/*" element={<CssRieng css={gocCss} ten="ho-so"><GiamDocApp /></CssRieng>} />
      <Route path="*" element={<CssRieng css={gocCss} ten="ho-so"><HoSoApp /></CssRieng>} />
    </Routes>
  )
}
