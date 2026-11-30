import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout, ROLE_TABS, TABS } from './components/AppLayout'
import { Loading } from './components/bits'
import { ApprovalsPage } from './pages/ApprovalsPage'
import { BulkPage } from './pages/BulkPage'
import { LoginPage } from './pages/LoginPage'
import { NewEnrollmentPage } from './pages/NewEnrollmentPage'
import { OverviewPage } from './pages/OverviewPage'
import { ReservationsPage } from './pages/ReservationsPage'
import { StaffPage } from './pages/StaffPage'
import { StudentPage } from './pages/StudentPage'
import { StudentsPage } from './pages/StudentsPage'
import { TasksPage } from './pages/TasksPage'
import { tokenStore } from './api/client'
import { useSession } from './session'

export function App() {
  const { user, role } = useSession()
  if (!tokenStore.get()) return <LoginPage />
  if (!user) return <Loading label="Đang mở…" />
  const home = TABS[ROLE_TABS[role][0]].path
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to={home} replace />} />
        <Route path="/viec" element={<TasksPage />} />
        <Route path="/duyet" element={<ApprovalsPage />} />
        <Route path="/bao-luu" element={<ReservationsPage />} />
        <Route path="/ho-so-moi" element={<NewEnrollmentPage />} />
        <Route path="/hoc-vien" element={<StudentsPage />} />
        <Route path="/hoc-vien/:sid" element={<StudentPage />} />
        <Route path="/tong-quan" element={<OverviewPage />} />
        <Route path="/cong-ngay" element={<BulkPage />} />
        <Route path="/nhan-su" element={<StaffPage />} />
        <Route path="*" element={<Navigate to={home} replace />} />
      </Route>
    </Routes>
  )
}
